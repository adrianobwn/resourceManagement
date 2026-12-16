-- Data uji SUS: kuesioner Adriano (Penugasan dan Persetujuan) dan Helmi (Kualitas Informasi).
-- Menghapus SELURUH data lalu mengisi ulang, jadi jalankan lagi untuk mengembalikan ke keadaan awal
-- sebelum setiap responden. Tabel harus sudah ada (jalankan backend sekali supaya Hibernate membuatnya).
-- Semua tanggal dihitung dari hari ini (WIB), jadi jalankan pada hari pengujian.
--   mysql -h HOST -P PORT -u USER -p DATABASE < data-uji-sus.sql
-- Kata sandi semua akun: InteleqUji2026
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE notifications; TRUNCATE history_logs; TRUNCATE project_request_resources; TRUNCATE assignment_requests;
TRUNCATE resource_assignments; TRUNCATE projects; TRUNCATE resources; TRUNCATE users;
SET FOREIGN_KEY_CHECKS = 1;

SET @d  = DATE(CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '+07:00'));
SET @now = CONVERT_TZ(UTC_TIMESTAMP(), '+00:00', '+07:00');

-- Akun
INSERT INTO users (user_id, name, email, password, user_type, account_status) VALUES
 (13, 'Admin',         'admin@inteleq.com',         '$2a$10$janOVbRV9a0ZHhNRa1sOOek75A.tZbWiwLUHI7rmGZCYvPprAQRMW', 'Admin',       'ACTIVE'),
 (14, 'Sugiharto',     'sugiharto@inteleq.com',     '$2a$10$janOVbRV9a0ZHhNRa1sOOek75A.tZbWiwLUHI7rmGZCYvPprAQRMW', 'DEV_MANAGER', 'ACTIVE'),
 (16, 'Budi Santoso',  'budi.santoso@inteleq.com',  '$2a$10$janOVbRV9a0ZHhNRa1sOOek75A.tZbWiwLUHI7rmGZCYvPprAQRMW', 'DEV_MANAGER', 'ACTIVE'),
 (17, 'Dewi Sarika',   'dewi.sarika@inteleq.com',   '$2a$10$janOVbRV9a0ZHhNRa1sOOek75A.tZbWiwLUHI7rmGZCYvPprAQRMW', 'DEV_MANAGER', 'ACTIVE'),
 (18, 'Eko Prasetyo',  'eko.prasetyo@inteleq.com',  '$2a$10$janOVbRV9a0ZHhNRa1sOOek75A.tZbWiwLUHI7rmGZCYvPprAQRMW', 'DEV_MANAGER', 'ACTIVE');

-- Resource (status diisi ulang di bawah dari penugasan aktif)
INSERT INTO resources (resource_id, resource_name, employee_id, email, status, level, reporting_manager_id) VALUES
 (1,  'Hendra Wijaya',    'EMP001', 'hendra.wijaya@inteleq.com',    'AVAILABLE', 'CEO', NULL),
 (2,  'Ratna Kusuma',     'EMP002', 'ratna.kusuma@inteleq.com',     'AVAILABLE', 'SBT', 1),
 (3,  'Bagus Prakoso',    'EMP003', 'bagus.prakoso@inteleq.com',    'AVAILABLE', 'SBT', 1),
 (4,  'Sinta Dewi',       'EMP004', 'sinta.dewi@inteleq.com',       'AVAILABLE', 'BT',  2),
 (5,  'Arif Budiman',     'EMP005', 'arif.budiman@inteleq.com',     'AVAILABLE', 'BT',  2),
 (6,  'Nadia Puspita',    'EMP006', 'nadia.puspita@inteleq.com',    'AVAILABLE', 'BT',  3),
 (7,  'Rizky Ramadhan',   'EMP007', 'rizky.ramadhan@inteleq.com',   'AVAILABLE', 'ABT', 4),
 (8,  'Putri Maharani',   'EMP008', 'putri.maharani@inteleq.com',   'AVAILABLE', 'ABT', 4),
 (9,  'Doni Setiawan',    'EMP009', 'doni.setiawan@inteleq.com',    'AVAILABLE', 'ABT', 5),
 (10, 'Melati Anggraini', 'EMP010', 'melati.anggraini@inteleq.com', 'AVAILABLE', 'ABT', 5),
 (11, 'Fajar Hidayat',    'EMP011', 'fajar.hidayat@inteleq.com',    'AVAILABLE', 'ABT', 6),
 (12, 'Citra Lestari',    'EMP012', 'citra.lestari@inteleq.com',    'AVAILABLE', 'ABT', 6),
 (13, 'Galih Pratama',    'EMP013', 'galih.pratama@inteleq.com',    'AVAILABLE', 'ABT', 3),
 (14, 'Wulan Sari',       'EMP014', 'wulan.sari@inteleq.com',       'AVAILABLE', 'ABT', 2),
 (15, 'Bayu Nugraha',     'EMP015', 'bayu.nugraha@inteleq.com',     'AVAILABLE', 'ABT', NULL);

INSERT INTO projects (project_id, project_name, client_name, dev_man_id, status) VALUES
 (1, 'Core Banking Migration', 'Bank Mandiri', 16, 'ONGOING'),
 (2, 'E-Wallet Redesign',      'OVO',          17, 'ONGOING'),
 (3, 'HRIS Modernization',     'Pertamina',    16, 'CLOSED'),
 (4, 'Retail POS Cloud',       'Alfamart',     18, 'ONGOING'),
 (6, 'Telemedicine Portal',    'Halodoc',      17, 'ONGOING'),
 (7, 'Smart Factory IoT',      'Astra',        14, 'HOLD'),
 (8, 'Insurance Claim Portal', 'Prudential',   18, 'CLOSED');

-- Penugasan
--  Aktif: Sinta, Rizky, Putri (berakhir besok, [R1] Helmi) di Core Banking; Arif ([R2]) dan Doni di E-Wallet;
--  Fajar di Retail POS; Citra di Telemedicine. Melati, Ratna, Nadia, Bayu tanpa penugasan aktif.
--  Riwayat Backend Developer (Galih, Bayu, Bagus) membuat filter Available + Backend Developer berisi.
INSERT INTO resource_assignments (assignment_id, resource_id, project_id, project_role, start_date, end_date, status) VALUES
 (1,  4,  1, 'Team Lead',           @d - INTERVAL 120 DAY, @d + INTERVAL 14 DAY,  'ACTIVE'),
 (2,  7,  1, 'Backend Developer',   @d - INTERVAL 100 DAY, @d + INTERVAL 75 DAY,  'ACTIVE'),
 (3,  8,  1, 'Frontend Developer',  @d - INTERVAL 130 DAY, @d + INTERVAL 1 DAY,   'ACTIVE'),
 (4,  5,  2, 'Team Lead',           @d - INTERVAL 120 DAY, @d + INTERVAL 45 DAY,  'ACTIVE'),
 (5,  9,  2, 'Backend Developer',   @d - INTERVAL 110 DAY, @d + INTERVAL 60 DAY,  'ACTIVE'),
 (6,  6,  3, 'Team Lead',           @d - INTERVAL 200 DAY, @d - INTERVAL 60 DAY,  'RELEASED'),
 (7,  10, 3, 'Quality Assurance',   @d - INTERVAL 170 DAY, @d - INTERVAL 80 DAY,  'RELEASED'),
 (8,  11, 4, 'Backend Developer',   @d - INTERVAL 100 DAY, @d + INTERVAL 80 DAY,  'ACTIVE'),
 (9,  12, 6, 'Frontend Developer',  @d - INTERVAL 120 DAY, @d + INTERVAL 20 DAY,  'ACTIVE'),
 (10, 13, 8, 'Backend Developer',   @d - INTERVAL 400 DAY, @d - INTERVAL 100 DAY, 'RELEASED'),
 (11, 14, 8, 'Quality Assurance',   @d - INTERVAL 390 DAY, @d - INTERVAL 100 DAY, 'RELEASED'),
 (12, 8,  3, 'Frontend Developer',  @d - INTERVAL 170 DAY, @d - INTERVAL 140 DAY, 'RELEASED'),
 (13, 15, 3, 'Backend Developer',   @d - INTERVAL 190 DAY, @d - INTERVAL 130 DAY, 'RELEASED'),
 (14, 3,  8, 'Backend Developer',   @d - INTERVAL 300 DAY, @d - INTERVAL 120 DAY, 'RELEASED');

UPDATE resources r SET status = IF(EXISTS (SELECT 1 FROM resource_assignments a WHERE a.resource_id = r.resource_id AND a.status = 'ACTIVE'), 'ASSIGNED', 'AVAILABLE');

-- Permintaan
--  1: Bayu ke Core Banking (PENDING, Admin menyetujui). 2: perpanjangan Doni di E-Wallet (PENDING, Admin menolak).
--  3: perpanjangan Rizky yang sudah disetujui (DevMan menelusuri statusnya). 4: pelepasan Melati yang sudah disetujui.
INSERT INTO assignment_requests (request_id, request_type, status, requester_id, project_id, resource_id, assignment_id, role, start_date, end_date, new_end_date, current_end_date, reason, created_at) VALUES
 (1, 'ASSIGN',  'PENDING',  16, 1, 15, NULL, 'Backend Developer', @d + INTERVAL 7 DAY, @d + INTERVAL 120 DAY, NULL, NULL, 'Butuh tambahan backend untuk modul pembayaran', @now - INTERVAL 1 DAY),
 (2, 'EXTEND',  'PENDING',  17, 2, 9,  5,    'Backend Developer', NULL, NULL, @d + INTERVAL 120 DAY, @d + INTERVAL 60 DAY, 'Scope bertambah', @now - INTERVAL 2 DAY),
 (3, 'EXTEND',  'APPROVED', 16, 1, 7,  2,    'Backend Developer', NULL, NULL, @d + INTERVAL 75 DAY,  @d + INTERVAL 45 DAY, 'Perpanjangan fase 3', @now - INTERVAL 40 DAY),
 (4, 'RELEASE', 'APPROVED', 16, 3, 10, 7,    'Quality Assurance', NULL, NULL, @d - INTERVAL 80 DAY,  @d - INTERVAL 60 DAY, 'Selesai lebih awal', @now - INTERVAL 82 DAY);

-- Catatan aktivitas (halaman Activities dan berkas ekspor)
INSERT INTO history_logs (entity_type, activity_type, description, performed_by, project_id, resource_id, resource_role, timestamp) VALUES
 ('ASSIGNMENT', 'ASSIGN',  'Assigned Sinta Dewi to Core Banking Migration as Team Lead',                          13, 1, 4,  'Team Lead',           @now - INTERVAL 120 DAY),
 ('ASSIGNMENT', 'ASSIGN',  'Assigned Rizky Ramadhan to Core Banking Migration as Backend Developer',              13, 1, 7,  'Backend Developer',   @now - INTERVAL 100 DAY),
 ('ASSIGNMENT', 'ASSIGN',  'Assigned Doni Setiawan to E-Wallet Redesign as Backend Developer',                    13, 2, 9,  'Backend Developer',   @now - INTERVAL 110 DAY),
 ('ASSIGNMENT', 'ASSIGN',  'Assigned Citra Lestari to Telemedicine Portal as Frontend Developer',                 13, 6, 12, 'Frontend Developer',  @now - INTERVAL 120 DAY),
 ('ASSIGNMENT', 'RELEASE', 'Released Melati Anggraini on HRIS Modernization on ' , 13, 3, 10, 'Quality Assurance', @now - INTERVAL 82 DAY),
 ('ASSIGNMENT', 'EXTEND',  'Extended Rizky Ramadhan on Core Banking Migration (requested by Budi Santoso) - Perpanjangan fase 3', 13, 1, 7, 'Backend Developer', @now - INTERVAL 40 DAY);
UPDATE history_logs SET description = CONCAT('Released Melati Anggraini on HRIS Modernization on ', @d - INTERVAL 80 DAY, ' (requested by Budi Santoso) - Selesai lebih awal') WHERE activity_type = 'RELEASE';

-- Notifikasi: dua permintaan baru untuk Admin, dua hasil keputusan lama untuk Budi
INSERT INTO notifications (recipient_id, type, message, is_read, created_at) VALUES
 (13, 'RESOURCE_REQUEST', 'Budi Santoso requested to assign Bayu Nugraha to Core Banking Migration as Backend Developer', 0, @now - INTERVAL 1 DAY),
 (13, 'RESOURCE_REQUEST', CONCAT('Dewi Sarika requested to extend Doni Setiawan on E-Wallet Redesign until ', @d + INTERVAL 120 DAY), 0, @now - INTERVAL 2 DAY),
 (16, 'APPROVAL_RESULT',  'Your EXTEND request for Rizky Ramadhan on Core Banking Migration has been approved', 1, @now - INTERVAL 40 DAY),
 (13, 'APPROVAL_RESULT',  'EXTEND request for Rizky Ramadhan on Core Banking Migration by Budi Santoso was approved', 1, @now - INTERVAL 40 DAY);
