// Dari junior ke senior. Level di atas ABT boleh menjadi Reporting Manager.
export const RESOURCE_LEVELS = ['ABT', 'BT', 'SBT', 'CEO'];

// Penugasan dihitung "berjalan" hanya selama berstatus ACTIVE, proyeknya masih
// terbuka, dan tanggal akhirnya belum lewat.
export const isCurrentAssignment = (a) => {
    if (!a || a.assignmentStatus !== 'ACTIVE' || a.projectStatus === 'CLOSED') return false;
    const end = new Date(a.endDate);
    end.setHours(23, 59, 59, 999); // ponytail: memakai tanggal lokal, zona waktu belum ditangani sampai API mengirim offset
    return end >= new Date();
};

export const currentAssignments = (assignments) => (assignments || []).filter(isCurrentAssignment);
