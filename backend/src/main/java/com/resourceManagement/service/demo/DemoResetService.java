package com.resourceManagement.service.demo;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Mengembalikan data ke kondisi awal (baseline) untuk sesi kuesioner. Hanya dibuat bila app.demo.enabled=true.
 * Tabel users tidak disentuh, jadi akun dan sesi login tetap sah. Semua tanggal dihitung dari hari ini (WIB).
 * Memakai JdbcTemplate agar tidak memicu notifikasi dan log baru dari aturan bisnis.
 */
@Service
@ConditionalOnProperty(name = "app.demo.enabled", havingValue = "true")
public class DemoResetService {

    static final ZoneId WIB = ZoneId.of("Asia/Jakarta");

    private final JdbcTemplate jdbc;

    public DemoResetService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional
    public Map<String, Integer> reset() {
        LocalDate d = LocalDate.now(WIB);
        LocalDateTime now = LocalDateTime.now(WIB);

        // Akun harus sudah ada; tidak dibuat di sini supaya tidak ada kata sandi karangan.
        int admin = userId("admin@inteleq.com");
        int budi = userId("budi.santoso@inteleq.com");
        int dewi = userId("dewi.sarika@inteleq.com");
        int eko = userId("eko.prasetyo@inteleq.com");
        int sugiharto = userId("sugiharto@inteleq.com");

        // Urutan menghormati kunci asing. DELETE (bukan TRUNCATE) agar ikut transaksi dan bisa dibatalkan.
        jdbc.update("DELETE FROM notifications");
        jdbc.update("DELETE FROM history_logs");
        jdbc.update("DELETE FROM project_request_resources");
        jdbc.update("DELETE FROM assignment_requests");
        jdbc.update("DELETE FROM resource_assignments");
        jdbc.update("DELETE FROM projects");
        jdbc.update("UPDATE resources SET reporting_manager_id = NULL");
        jdbc.update("DELETE FROM resources");

        // Resource: id, nama, employee id, level, id atasan (atasan selalu bernomor lebih kecil)
        Object[][] resources = {
            {1, "Hendra Wijaya", "EMP001", "CEO", null},
            {2, "Ratna Kusuma", "EMP002", "SBT", 1},
            {3, "Bagus Prakoso", "EMP003", "SBT", 1},
            {4, "Sinta Dewi", "EMP004", "BT", 2},
            {5, "Arif Budiman", "EMP005", "BT", 2},
            {6, "Nadia Puspita", "EMP006", "BT", 3},
            {7, "Rizky Ramadhan", "EMP007", "ABT", 4},
            {8, "Putri Maharani", "EMP008", "ABT", 4},
            {9, "Doni Setiawan", "EMP009", "ABT", 5},
            {10, "Melati Anggraini", "EMP010", "ABT", 5},
            {11, "Fajar Hidayat", "EMP011", "ABT", 6},
            {12, "Citra Lestari", "EMP012", "ABT", 6},
            {13, "Galih Pratama", "EMP013", "ABT", 3},
            {14, "Wulan Sari", "EMP014", "ABT", 2},
            {15, "Bayu Nugraha", "EMP015", "ABT", null},
        };
        for (Object[] r : resources) {
            String email = ((String) r[1]).toLowerCase().replace(' ', '.') + "@inteleq.com";
            jdbc.update("INSERT INTO resources (resource_id, resource_name, employee_id, email, status, level, "
                    + "reporting_manager_id) VALUES (?, ?, ?, ?, 'AVAILABLE', ?, ?)",
                    r[0], r[1], r[2], email, r[3], r[4]);
        }

        // Proyek: id, nama, klien, id DevMan, status
        Object[][] projects = {
            {1, "Core Banking Migration", "Bank Mandiri", budi, "ONGOING"},
            {2, "E-Wallet Redesign", "OVO", dewi, "ONGOING"},
            {3, "HRIS Modernization", "Pertamina", budi, "CLOSED"},
            {4, "Retail POS Cloud", "Alfamart", eko, "ONGOING"},
            {6, "Telemedicine Portal", "Halodoc", dewi, "ONGOING"},
            {7, "Smart Factory IoT", "Astra", sugiharto, "HOLD"},
            {8, "Insurance Claim Portal", "Prudential", eko, "CLOSED"},
        };
        for (Object[] p : projects) {
            jdbc.update("INSERT INTO projects (project_id, project_name, client_name, dev_man_id, status) "
                    + "VALUES (?, ?, ?, ?, ?)", p);
        }

        // Penugasan: id, resource, proyek, peran, mulai (D-n), berakhir (D+n), status
        Object[][] assignments = {
            {1, 5, 2, "Team Lead", -121, 44, "ACTIVE"},
            {2, 12, 6, "Frontend Developer", -121, 19, "ACTIVE"},
            {3, 9, 2, "Backend Developer", -111, 59, "ACTIVE"},
            {4, 11, 4, "Backend Developer", -101, 79, "ACTIVE"},
            {5, 8, 1, "Frontend Developer", -131, 1, "ACTIVE"},
            {6, 7, 1, "Backend Developer", -101, 74, "ACTIVE"},
            {7, 4, 1, "Team Lead", -121, 13, "ACTIVE"},
            {8, 3, 8, "Backend Developer", -301, -121, "RELEASED"},
            {9, 15, 3, "Backend Developer", -191, -131, "RELEASED"},
            {10, 13, 8, "Backend Developer", -401, -101, "RELEASED"},
            {11, 10, 3, "Quality Assurance", -171, -81, "RELEASED"},
            {12, 6, 3, "Team Lead", -201, -61, "RELEASED"},
            {13, 8, 3, "Frontend Developer", -171, -141, "RELEASED"},
            {14, 14, 8, "Quality Assurance", -391, -101, "RELEASED"},
        };
        for (Object[] a : assignments) {
            jdbc.update("INSERT INTO resource_assignments (assignment_id, resource_id, project_id, project_role, "
                    + "start_date, end_date, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    a[0], a[1], a[2], a[3], d.plusDays((int) a[4]), d.plusDays((int) a[5]), a[6]);
        }
        // Status resource mengikuti penugasan ACTIVE-nya.
        jdbc.update("UPDATE resources SET status = CASE WHEN EXISTS (SELECT 1 FROM resource_assignments a "
                + "WHERE a.resource_id = resources.resource_id AND a.status = 'ACTIVE') "
                + "THEN 'ASSIGNED' ELSE 'AVAILABLE' END");

        // Permintaan: id, jenis, status, pengaju, proyek, resource, id penugasan, peran, mulai, selesai,
        // tanggal berakhir baru, tanggal berakhir saat ini, alasan, diajukan (D-n)
        jdbc.update("INSERT INTO assignment_requests (request_id, request_type, status, requester_id, project_id, "
                + "resource_id, assignment_id, role, start_date, end_date, new_end_date, current_end_date, reason, "
                + "created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                1, "ASSIGN", "PENDING", budi, 1, 15, null, "Backend Developer", d.plusDays(6), d.plusDays(119),
                null, null, "Butuh tambahan backend untuk modul pembayaran", now.minusDays(2));
        jdbc.update("INSERT INTO assignment_requests (request_id, request_type, status, requester_id, project_id, "
                + "resource_id, assignment_id, role, new_end_date, current_end_date, reason, created_at) "
                + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                2, "EXTEND", "PENDING", dewi, 2, 9, 3, "Backend Developer", d.plusDays(119), d.plusDays(59),
                "Scope bertambah", now.minusDays(3));
        jdbc.update("INSERT INTO assignment_requests (request_id, request_type, status, requester_id, project_id, "
                + "resource_id, assignment_id, role, new_end_date, current_end_date, reason, created_at) "
                + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                3, "EXTEND", "APPROVED", budi, 1, 7, 6, "Backend Developer", d.plusDays(74), d.plusDays(44),
                "Perpanjangan fase 3", now.minusDays(41));
        jdbc.update("INSERT INTO assignment_requests (request_id, request_type, status, requester_id, project_id, "
                + "resource_id, assignment_id, role, new_end_date, current_end_date, reason, created_at) "
                + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                4, "RELEASE", "APPROVED", budi, 3, 10, 11, "Quality Assurance", d.minusDays(81), d.minusDays(61),
                "Selesai lebih awal", now.minusDays(83));

        // Catatan aktivitas: deskripsi, jenis, resource, proyek, peran, waktu
        Object[][] logs = {
            {"ASSIGN", "Assigned Sinta Dewi to Core Banking Migration as Team Lead", 4, 1, "Team Lead", 121},
            {"ASSIGN", "Assigned Citra Lestari to Telemedicine Portal as Frontend Developer", 12, 6,
                "Frontend Developer", 121},
            {"ASSIGN", "Assigned Doni Setiawan to E-Wallet Redesign as Backend Developer", 9, 2,
                "Backend Developer", 111},
            {"ASSIGN", "Assigned Rizky Ramadhan to Core Banking Migration as Backend Developer", 7, 1,
                "Backend Developer", 101},
            {"RELEASE", "Released Melati Anggraini on HRIS Modernization on " + d.minusDays(81)
                + " (requested by Budi Santoso) - Selesai lebih awal", 10, 3, "Quality Assurance", 83},
            {"EXTEND", "Extended Rizky Ramadhan on Core Banking Migration (requested by Budi Santoso) "
                + "- Perpanjangan fase 3", 7, 1, "Backend Developer", 41},
        };
        for (Object[] l : logs) {
            jdbc.update("INSERT INTO history_logs (entity_type, activity_type, description, performed_by, "
                    + "project_id, resource_id, resource_role, timestamp) VALUES ('ASSIGNMENT', ?, ?, ?, ?, ?, ?, ?)",
                    l[0], l[1], admin, l[3], l[2], l[4], now.minusDays((int) l[5]));
        }

        // Notifikasi untuk Admin, semuanya sudah dibaca.
        jdbc.update("INSERT INTO notifications (recipient_id, type, message, is_read, created_at) VALUES "
                + "(?, 'RESOURCE_REQUEST', ?, 1, ?)", admin,
                "Budi Santoso requested to assign Bayu Nugraha to Core Banking Migration as Backend Developer",
                now.minusDays(2));
        jdbc.update("INSERT INTO notifications (recipient_id, type, message, is_read, created_at) VALUES "
                + "(?, 'RESOURCE_REQUEST', ?, 1, ?)", admin,
                "Dewi Sarika requested to extend Doni Setiawan on E-Wallet Redesign until " + d.plusDays(119),
                now.minusDays(3));
        jdbc.update("INSERT INTO notifications (recipient_id, type, message, is_read, created_at) VALUES "
                + "(?, 'APPROVAL_RESULT', ?, 1, ?)", admin,
                "EXTEND request for Rizky Ramadhan on Core Banking Migration by Budi Santoso was approved",
                now.minusDays(41));

        Map<String, Integer> ringkasan = new LinkedHashMap<>();
        ringkasan.put("resources", resources.length);
        ringkasan.put("projects", projects.length);
        ringkasan.put("assignments", assignments.length);
        ringkasan.put("requests", 4);
        ringkasan.put("historyLogs", logs.length);
        ringkasan.put("notifications", 3);
        return ringkasan;
    }

    private int userId(String email) {
        return jdbc.query("SELECT user_id FROM users WHERE email = ?", rs -> {
            if (rs.next()) return rs.getInt(1);
            throw new IllegalStateException("Akun " + email + " tidak ada, reset dibatalkan");
        }, email);
    }
}
