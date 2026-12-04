import React, { useEffect, useState } from 'react';
import ProjectCountBadge from '../components/ProjectCountBadge';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import StatusBadge from '../components/StatusBadge';
import Toast from '../components/Toast';
import api from '../utils/api';
import { currentAssignments } from '../utils/assignments';
import * as XLSX from 'xlsx';

const DevmanResources = () => {
    const navigate = useNavigate();
    const [resources, setResources] = useState([]);
    const [filteredResources, setFilteredResources] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeFilter, setActiveFilter] = useState('all');
    const [roleFilter, setRoleFilter] = useState('all');
    const [dateFilter, setDateFilter] = useState('');
    const [isLoading, setIsLoading] = useState(true);
    const [notification, setNotification] = useState({ show: false, message: '', type: 'info', closing: false });

    const [assignmentData, setAssignmentData] = useState({
        project: '',
        role: '',
        startDate: '',
        endDate: ''
    });
    const [assignModal, setAssignModal] = useState({ show: false, resource: null });
    // Tanggal akhir proyek terpilih = tanggal akhir paling lambat di antara penugasannya.
    const [projectEndDate, setProjectEndDate] = useState(null);
    const [trackRecordModal, setTrackRecordModal] = useState({ show: false, resource: null });
    const [hoveredProject, setHoveredProject] = useState(null);
    const [projects, setProjects] = useState([]);

    // State tooltip
    const [tooltipState, setTooltipState] = useState({
        show: false,
        x: 0,
        y: 0,
        data: null
    });

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (!token) {
            navigate('/');
            return;
        }
        fetchResources();
        fetchProjects();
    }, [navigate]);

    const fetchResources = async () => {
        try {
            setIsLoading(true);
            const response = await api.get(`/resources?t=${Date.now()}`);
            setResources(response.data);
            setFilteredResources(response.data);
        } catch (error) {
            console.error('Error fetching resources:', error);
            showNotification('Failed to fetch resources', 'error');
        } finally {
            setIsLoading(false);
        }
    };

    const fetchProjects = async () => {
        try {
            const response = await api.get('/projects');
            setProjects(response.data);
        } catch (error) {
            console.error('Error fetching projects:', error);
        }
    };

    const handleExport = () => {
        try {
            // Satu baris per penugasan aktif, supaya orang yang ada di dua proyek tidak terpotong.
            const exportData = [];

            filteredResources.forEach(resource => {
                const identity = {
                    'Resource Name': resource.resourceName,
                    'Level': resource.level || 'ABT',
                    'Email': resource.email,
                    'Reporting Manager': resource.reportingManagerName || '',
                    'Status': resource.status
                };

                const ongoing = currentAssignments(resource.currentAssignments);

                if (ongoing.length === 0) {
                    exportData.push({ ...identity, 'Project': '', 'Role': '', 'Start Date': '', 'End Date': '' });
                } else {
                    ongoing.forEach(a => {
                        exportData.push({
                            ...identity,
                            'Project': a.projectName,
                            'Role': a.projectRole,
                            'Start Date': new Date(a.startDate).toLocaleDateString('en-GB'),
                            'End Date': new Date(a.endDate).toLocaleDateString('en-GB')
                        });
                    });
                }
            });

            const ws = XLSX.utils.json_to_sheet(exportData);
            ws['!cols'] = [
                { wch: 30 }, // Nama resource
                { wch: 8 },  // Level
                { wch: 30 }, // Email
                { wch: 30 }, // Reporting Manager
                { wch: 12 }, // Status
                { wch: 35 }, // Proyek
                { wch: 25 }, // Role
                { wch: 15 }, // Tanggal mulai
                { wch: 15 }  // Tanggal selesai
            ];
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'Resources');
            XLSX.writeFile(wb, `DevMan_Resources_${new Date().toISOString().split('T')[0]}.xlsx`);

            showNotification('Resources data exported successfully!', 'success');
        } catch (error) {
            console.error('Error exporting data:', error);
            showNotification('Failed to export data', 'error');
        }
    };

    const handleDateFilterChange = (e) => {
        setDateFilter(e.target.value);
    };

    useEffect(() => {
        // Mulai dengan semua resource
        let result = resources.map(r => ({ ...r })); // buat salinan dangkal

        // 1. Terapkan FILTER TANGGAL lebih dulu untuk menentukan status/ketersediaan pada tanggal tersebut
        if (dateFilter) {
            const selectedDate = new Date(dateFilter);
            selectedDate.setHours(0, 0, 0, 0);

            result = result.map(resource => {
                // Periksa apakah resource punya penugasan aktif pada tanggal terpilih
                const activeAssignmentOnDate = resource.currentAssignments?.find(assignment => {
                    const start = new Date(assignment.startDate);
                    start.setHours(0, 0, 0, 0);
                    const end = new Date(assignment.endDate);
                    end.setHours(0, 0, 0, 0);

                    // Periksa apakah tanggal terpilih berada dalam rentang [mulai, selesai]
                    return selectedDate >= start && selectedDate <= end && assignment.assignmentStatus === 'ACTIVE';
                });

                if (activeAssignmentOnDate) {
                    return {
                        ...resource,
                        status: 'ASSIGNED'
                    };
                } else {
                    return {
                        ...resource,
                        status: 'AVAILABLE'
                    };
                }
            });
        }

        // 2. Saring menurut status
        if (activeFilter !== 'all') {
            result = result.filter(
                (r) => r.status.toLowerCase() === activeFilter.toLowerCase()
            );
        }

        // 3. Saring menurut kata pencarian
        if (searchQuery) {
            result = result.filter((r) =>
                r.resourceName.toLowerCase().includes(searchQuery.toLowerCase())
            );
        }

        // 4. Saring menurut role: seluruh riwayat, jadi mantan pemegang role (termasuk yang available) tetap muncul
        if (roleFilter !== 'all') {
            result = result.filter((r) =>
                // currentAssignments dari API berisi seluruh riwayat penugasan
                r.currentAssignments?.some((assignment) => assignment.projectRole === roleFilter)
            );
        }

        setFilteredResources(result);
    }, [searchQuery, activeFilter, roleFilter, resources, dateFilter]);

    const showNotification = (message, type = 'info') => {
        setNotification({ show: true, message, type, closing: false });
        // Sembunyikan otomatis setelah 4 detik dengan animasi halus
        setTimeout(() => {
            setNotification(prev => ({ ...prev, closing: true }));
            setTimeout(() => {
                setNotification({ show: false, message: '', type: 'info', closing: false });
            }, 300);
        }, 4000);
    };

    const handleAssignToProject = (resource) => {
        setAssignModal({ show: true, resource });
    };

    const closeAssignModal = () => {
        setAssignModal({ show: false, resource: null });
        setProjectEndDate(null);
        setAssignmentData({
            project: '',
            role: '',
            startDate: '',
            endDate: ''
        });
    };

    // Proyek tidak punya tanggal akhir sendiri; proyek berakhir saat resource terakhirnya berakhir.
    const fetchProjectEndDate = async (projectId) => {
        setProjectEndDate(null);
        if (!projectId) return;
        try {
            const { data } = await api.get(`/projects/${projectId}/resources`);
            const dates = (data || [])
                .filter(r => r.endDate)
                .map(r => new Date(r.endDate).getTime());
            setProjectEndDate(dates.length ? new Date(Math.max(...dates)) : null);
        } catch (error) {
            console.error('Error fetching project resources:', error);
        }
    };

    const handleAssign = async () => {
        // Validasi
        if (!assignmentData.project || !assignmentData.role || !assignmentData.startDate || !assignmentData.endDate) {
            showNotification('Please fill in all fields', 'error');
            return;
        }

        // Validasi rentang tanggal
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const start = new Date(assignmentData.startDate);
        const end = new Date(assignmentData.endDate);

        if (start < today) {
            showNotification('Start Date cannot be in the past', 'error');
            return;
        }

        if (end <= start) {
            showNotification('End Date must be after Start Date', 'error');
            return;
        }

        try {
            const assignData = {
                resourceId: assignModal.resource.resourceId,
                projectId: parseInt(assignmentData.project),
                projectRole: assignmentData.role,
                startDate: assignmentData.startDate,
                endDate: assignmentData.endDate
            };
            await api.post('/requests/assign', assignData);
            closeAssignModal();
            showNotification('Assignment request submitted for approval!', 'success');
            fetchResources(); // Muat ulang daftar
        } catch (error) {
            console.error('Error assigning resource:', error);
            showNotification(error.response?.data?.message || 'Failed to submit assignment request', 'error');
        }
    };

    const handleViewTrackRecord = (resource) => {
        setTrackRecordModal({ show: true, resource });
    };

    const closeTrackRecordModal = () => {
        setTrackRecordModal({ show: false, resource: null });
    };

    const closeNotification = () => {
        setNotification(prev => ({ ...prev, closing: true }));
        setTimeout(() => {
            setNotification({ show: false, message: '', closing: false });
        }, 300);
    };

    // Kunci scroll halaman
    useEffect(() => {
        if (assignModal.show || trackRecordModal.show) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'auto';
        }

        return () => {
            document.body.style.overflow = 'auto';
        };
    }, [assignModal.show, trackRecordModal.show]);

    return (
        <div className="flex min-h-screen bg-[#E6F2F1] font-['SF_Pro_Display']">
            {/* Notifikasi Toast */}
            <Toast
                show={notification.show}
                message={notification.message}
                type={notification.type}
                onClose={closeNotification}
                closing={notification.closing}
            />

            {/* Modal Detail untuk resource ASSIGNED */}
            {/* Modal Assign to Project */}
            {assignModal.show && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center transition-all duration-300 ease-out animate-fade-in"
                    style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}
                >
                    <div
                        className="rounded-2xl relative flex flex-col animate-scale-in bg-white"
                        style={{ width: '620px', height: '580px' }}
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between px-8 pt-6 pb-4">
                            <h2 className="font-bold text-black" style={{ fontSize: '30px', fontFamily: 'SF Pro Display' }}>
                                Assign to a Project
                            </h2>
                            <button
                                onClick={closeAssignModal}
                                className="text-gray-500 hover:text-gray-700 transition-colors"
                            >
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>

                        {/* Garis di bawah judul */}
                        <div className="border-b border-gray-300"></div>

                        {/* Isi Form */}
                        <div className="px-8 py-6 flex-1 overflow-y-auto">
                            {/* Info Pengguna: tata letak sesuai gambar acuan */}
                            <div
                                className="flex items-center justify-between mb-6 px-4 py-3 rounded-lg"
                                style={{
                                    backgroundColor: 'rgba(200, 200, 200, 0.3)'
                                }}
                            >
                                {/* Sisi kiri: foto profil dan nama */}
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-[#CAF0F8] flex items-center justify-center">
                                        <svg className="w-6 h-6 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                        </svg>
                                    </div>
                                    <h3 className="font-bold text-black" style={{ fontSize: '16px', fontFamily: 'SF Pro Display' }}>
                                        {assignModal.resource?.resourceName}
                                    </h3>
                                </div>
                                {/* Sisi kanan: badge status */}
                                <div className="flex items-center gap-2">
                                    <ProjectCountBadge count={assignModal.resource?.projectCount || 0} size="small" />
                                    <StatusBadge
                                        status={assignModal.resource?.status}
                                        className="text-xs"
                                        style={{ fontSize: '11px' }}
                                    />
                                </div>
                            </div>

                            {/* Proyek Saat Ini */}
                            {currentAssignments(assignModal.resource?.currentAssignments).length > 0 && (
                                <div className="mb-6">
                                    <h4 className="font-bold text-black mb-3" style={{ fontSize: '20px', fontFamily: 'SF Pro Display' }}>
                                        Current Project{currentAssignments(assignModal.resource?.currentAssignments).length > 1 ? 's' : ''}
                                    </h4>
                                    <div className="space-y-2">
                                        {currentAssignments(assignModal.resource?.currentAssignments).map((assignment, index) => (
                                            <p key={assignment.assignmentId} className="text-black" style={{ fontSize: '14px', fontFamily: 'SF Pro Display' }}>
                                                {index + 1}. {assignment.projectName} - Ends : {new Date(assignment.endDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
                                            </p>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Pemisah */}
                            <div className="border-b border-gray-300 mb-6"></div>

                            {/* Pemilihan Proyek */}
                            <div className="space-y-4">
                                {/* 1. Proyek */}
                                <div>
                                    <label className="block mb-2 font-bold text-black" style={{ fontSize: '16px', fontFamily: 'SF Pro Display' }}>
                                        1. Project
                                    </label>
                                    <div className="relative">
                                        <select
                                            value={assignmentData.project}
                                            onChange={(e) => {
                                                setAssignmentData(prev => ({ ...prev, project: e.target.value }));
                                                fetchProjectEndDate(e.target.value);
                                            }}
                                            className="bg-white focus:outline-none focus:ring-1 focus:ring-[#CAF0F8] w-full appearance-none"
                                            style={{ height: '40px', border: '1px solid #A9A9A9', borderRadius: '8px', padding: '0 35px 0 12px', fontSize: '14px', fontFamily: 'SF Pro Display' }}
                                        >
                                            <option value="">Select project</option>
                                            {projects
                                                .filter(project => project.status !== 'CLOSED')
                                                .map(project => (
                                                    <option key={project.projectId} value={project.projectId}>
                                                        {project.projectName}
                                                    </option>
                                                ))}
                                        </select>
                                        <svg className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                                        </svg>
                                    </div>
                                </div>

                                {/* 2. Pilih Role */}
                                <div>
                                    <label className="block mb-3 font-bold text-black" style={{ fontSize: '16px', fontFamily: 'SF Pro Display' }}>
                                        2. Select Role
                                    </label>

                                    {/* Role Proyek */}
                                    <div className="mb-4">
                                        <label className="block mb-2 text-black" style={{ fontSize: '14px', fontWeight: '500', fontFamily: 'SF Pro Display' }}>
                                            Project Role
                                        </label>
                                        <div className="relative">
                                            <select
                                                value={assignmentData.role}
                                                onChange={(e) => setAssignmentData(prev => ({ ...prev, role: e.target.value }))}
                                                className="bg-white focus:outline-none focus:ring-1 focus:ring-[#CAF0F8] w-full appearance-none"
                                                style={{ height: '40px', border: '1px solid #A9A9A9', borderRadius: '8px', padding: '0 35px 0 12px', fontSize: '14px', fontFamily: 'SF Pro Display' }}
                                            >
                                                <option value="">Select role</option>
                                                <option value="Team Lead">Team Lead</option>
                                                <option value="Backend Developer">Backend Developer</option>
                                                <option value="Frontend Developer">Frontend Developer</option>
                                                <option value="Quality Assurance">Quality Assurance</option>
                                            </select>
                                            <svg className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                                            </svg>
                                        </div>
                                    </div>

                                    {/* Durasi Penugasan */}
                                    <div>
                                        <label className="block mb-2 text-black" style={{ fontSize: '14px', fontWeight: '500', fontFamily: 'SF Pro Display' }}>
                                            Assignment Duration
                                        </label>
                                        <div className="flex items-center gap-3">
                                            <div className="relative flex-1">
                                                <input
                                                    type="date"
                                                    value={assignmentData.startDate}
                                                    onChange={(e) => setAssignmentData(prev => ({ ...prev, startDate: e.target.value }))}
                                                    className="bg-white focus:outline-none focus:ring-1 focus:ring-[#CAF0F8] w-full"
                                                    style={{ height: '40px', border: '1px solid #A9A9A9', borderRadius: '8px', padding: '0 12px', fontSize: '14px', fontFamily: 'SF Pro Display' }}
                                                />
                                            </div>
                                            <span className="text-gray-600" style={{ fontSize: '14px', fontFamily: 'SF Pro Display' }}>to</span>
                                            <div className="relative flex-1">
                                                <input
                                                    type="date"
                                                    value={assignmentData.endDate}
                                                    min={assignmentData.startDate || ''}
                                                    onChange={(e) => setAssignmentData(prev => ({ ...prev, endDate: e.target.value }))}
                                                    className="bg-white focus:outline-none focus:ring-1 focus:ring-[#CAF0F8] w-full"
                                                    style={{ height: '40px', border: '1px solid #A9A9A9', borderRadius: '8px', padding: '0 12px', fontSize: '14px', fontFamily: 'SF Pro Display' }}
                                                />
                                            </div>
                                        </div>
                                        <p className="text-gray-500 mt-2" style={{ fontSize: '12px', fontFamily: 'SF Pro Display' }}>
                                            {!assignmentData.project
                                                ? 'Hint : Select a project to see when it ends'
                                                : projectEndDate
                                                    ? `Hint : Project ends ${projectEndDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`
                                                    : 'Hint : Project has no assigned resources yet'}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Tombol Footer */}
                        <div className="flex items-center justify-between px-8 pb-6 pt-4 border-t border-gray-300">
                            <button
                                onClick={closeAssignModal}
                                className="px-8 py-2 bg-[#D9D9D9] text-black font-bold rounded-lg hover:bg-gray-300 transition-colors"
                                style={{ width: '120px', fontSize: '16px', fontFamily: 'SF Pro Display' }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAssign}
                                disabled={
                                    !assignmentData.project ||
                                    !assignmentData.role ||
                                    !assignmentData.startDate ||
                                    !assignmentData.endDate ||
                                    new Date(assignmentData.endDate) < new Date(assignmentData.startDate)
                                }
                                className="font-bold text-black hover:opacity-90 transition-colors"
                                style={{
                                    width: '100px',
                                    height: '40px',
                                    fontSize: '14px',
                                    fontFamily: 'SF Pro Display',
                                    backgroundColor: '#CAF0F8',
                                    borderRadius: '8px',
                                    opacity: (
                                        !assignmentData.project ||
                                        !assignmentData.role ||
                                        !assignmentData.startDate ||
                                        !assignmentData.endDate ||
                                        new Date(assignmentData.endDate) < new Date(assignmentData.startDate)
                                    ) ? 0.5 : 1,
                                    cursor: (
                                        !assignmentData.project ||
                                        !assignmentData.role ||
                                        !assignmentData.startDate ||
                                        !assignmentData.endDate ||
                                        new Date(assignmentData.endDate) < new Date(assignmentData.startDate)
                                    ) ? 'not-allowed' : 'pointer'
                                }}
                            >
                                Assign
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Track Record */}
            {trackRecordModal.show && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center transition-all duration-300 ease-out animate-fade-in"
                    style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}
                >
                    <div
                        className="rounded-2xl relative flex flex-col animate-scale-in bg-white"
                        style={{ width: 'min(1300px, 95vw)', maxHeight: '90vh' }}
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between px-8 pt-6 pb-4">
                            <h2 className="font-bold text-black" style={{ fontSize: '30px', fontFamily: 'SF Pro Display' }}>
                                {trackRecordModal.resource?.resourceName}
                            </h2>
                            <button
                                onClick={closeTrackRecordModal}
                                className="text-gray-500 hover:text-gray-700 transition-colors"
                            >
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>

                        {/* Garis di bawah judul */}
                        <div className="border-b border-gray-300"></div>

                        {/* Ringkasan detail, digabung dari modal Detail lama */}
                        <div className="px-8 pt-4 flex flex-wrap gap-x-10 gap-y-2" style={{ fontSize: '14px' }}>
                            <div>
                                <span className="text-gray-500">Level: </span>
                                <span className="font-bold text-gray-800">{trackRecordModal.resource?.level || '-'}</span>
                            </div>
                            <div>
                                <span className="text-gray-500">Email: </span>
                                <span className="font-bold text-gray-800">{trackRecordModal.resource?.email}</span>
                            </div>
                            <div>
                                <span className="text-gray-500">Reporting Manager: </span>
                                <span className="font-bold text-gray-800">
                                    {trackRecordModal.resource?.reportingManagerName || 'Not set'}
                                </span>
                            </div>
                            <div>
                                <span className="text-gray-500">Status: </span>
                                <span className="font-bold text-gray-800">{trackRecordModal.resource?.status}</span>
                            </div>
                            <div>
                                <span className="text-gray-500">Active Projects: </span>
                                <span className="font-bold text-gray-800">
                                    {currentAssignments(trackRecordModal.resource?.currentAssignments).length}
                                </span>
                            </div>
                        </div>

                        {/* Isi Timeline */}
                        <div className="px-8 py-6 flex-1 overflow-auto custom-scrollbar">
                            <div className="rounded-lg w-full" style={{ minWidth: '900px' }}>
                                {/* Header Bulan */}
                                <div className="grid grid-cols-9 gap-0">
                                    {(() => {
                                        const now = new Date();
                                        const currentMonth = now.getMonth(); // 0-11
                                        const currentYear = now.getFullYear();
                                        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];

                                        // Buat 9 bulan, dimulai dari 4 bulan lalu
                                        const months = [];
                                        for (let i = -4; i <= 4; i++) {
                                            const date = new Date(currentYear, currentMonth + i, 1);
                                            const monthName = monthNames[date.getMonth()];
                                            const year = date.getFullYear();
                                            months.push({ name: `${monthName} ${year}`, isCurrent: i === 0 });
                                        }

                                        return months.map((month, index) => (
                                            <div
                                                key={index}
                                                className="text-center py-3 font-bold border border-gray-300"
                                                style={{
                                                    fontSize: '20px',
                                                    fontFamily: 'SF Pro Display',
                                                    backgroundColor: month.isCurrent ? '#0059FF' : 'rgba(0, 180, 216, 0.2)',
                                                    color: month.isCurrent ? '#FFFFFF' : '#000000',
                                                    borderTopLeftRadius: index === 0 ? '8px' : '0',
                                                    borderTopRightRadius: index === 8 ? '8px' : '0'
                                                }}
                                            >
                                                {month.name}
                                            </div>
                                        ));
                                    })()}
                                </div>

                                {/* Kontainer baris yang dapat di-scroll */}
                                <div className="overflow-y-auto" style={{ height: '470.4px' }}>
                                    <div className="space-y-0 relative">
                                        {(() => {
                                            const now = new Date();
                                            const currentMonth = now.getMonth();
                                            const currentYear = now.getFullYear();
                                            const startDate = new Date(currentYear, currentMonth - 4, 1);
                                            const assignments = trackRecordModal.resource?.currentAssignments || [];
                                            // Pastikan minimal 4 baris agar tinggi terisi rapi saat kosong, atau cukup petakan penugasan
                                            const totalRows = Math.max(4, assignments.length);

                                            // Fungsi untuk menghitung posisi berdasarkan tanggal
                                            const getMonthPosition = (date) => {
                                                const d = new Date(date);
                                                const monthDiff = (d.getFullYear() - startDate.getFullYear()) * 12 + (d.getMonth() - startDate.getMonth());
                                                return Math.max(0, Math.min(9, monthDiff));
                                            };

                                            const getProjectColor = (assignment) => {
                                                if (assignment.assignmentStatus === 'ACTIVE') return '#06D001'; // Hijau untuk Active
                                                if (assignment.projectStatus === 'HOLD') return '#F97316'; // Oranye untuk Hold
                                                return '#FF0000'; // Merah untuk lainnya (Released, Expired, Closed)
                                            };

                                            const rows = [];
                                            for (let i = 0; i < totalRows; i++) {
                                                const assignment = assignments[i];

                                                rows.push(
                                                    <div key={i} className="relative" style={{ height: '117.6px' }}>
                                                        {/* Latar grid untuk baris */}
                                                        <div className="grid grid-cols-9 h-full">
                                                            {Array.from({ length: 9 }).map((_, index) => (
                                                                <div
                                                                    key={index}
                                                                    className="border-r border-b border-l border-gray-300"
                                                                    style={{
                                                                        borderBottomLeftRadius: i === totalRows - 1 && index === 0 ? '8px' : '0',
                                                                        borderBottomRightRadius: i === totalRows - 1 && index === 8 ? '8px' : '0'
                                                                    }}
                                                                ></div>
                                                            ))}
                                                        </div>

                                                        {/* Batang proyek (jika ada penugasan) */}
                                                        {assignment && (() => {
                                                            const startPos = getMonthPosition(assignment.startDate);
                                                            const endPos = getMonthPosition(assignment.endDate) + 1; // +1 agar mencakup satu bulan penuh
                                                            const width = ((endPos - startPos) / 9) * 100;
                                                            const left = (startPos / 9) * 100;
                                                            const color = getProjectColor(assignment);
                                                            const startDateObj = new Date(assignment.startDate);
                                                            const endDateObj = new Date(assignment.endDate);
                                                            const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

                                                            // Tampilkan hanya jika terlihat dalam rentang 9 bulan
                                                            if (width <= 0) return null;

                                                            return (
                                                                <div
                                                                    className="absolute flex items-center justify-center rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
                                                                    style={{
                                                                        left: `${left}%`,
                                                                        width: `${Math.min(width, 100 - left)}%`,
                                                                        height: '60px',
                                                                        top: '50%',
                                                                        transform: 'translateY(-50%)',
                                                                        backgroundColor: color
                                                                    }}
                                                                    onMouseEnter={(e) => {
                                                                        const rect = e.currentTarget.getBoundingClientRect();
                                                                        setTooltipState({
                                                                            show: true,
                                                                            x: rect.left + rect.width / 2,
                                                                            y: rect.top,
                                                                            data: {
                                                                                assignment,
                                                                                startDateObj,
                                                                                endDateObj,
                                                                                monthNames,
                                                                                now: new Date()
                                                                            }
                                                                        });
                                                                    }}
                                                                    onMouseLeave={() => setTooltipState({ show: false, x: 0, y: 0, data: null })}
                                                                >
                                                                    <span className="font-bold text-white text-center px-4 truncate" style={{ fontSize: '16px', fontFamily: 'SF Pro Display' }}>
                                                                        {assignment.projectName} • {assignment.projectRole}
                                                                    </span>
                                                                </div>
                                                            );
                                                        })()}
                                                    </div>
                                                );
                                            }
                                            return rows;
                                        })()}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Legenda */}
                        <div className="flex items-center justify-center gap-6 pb-6">
                            <div className="flex items-center gap-2">
                                <div className="w-4 h-4 rounded-full" style={{ backgroundColor: '#06D001' }}></div>
                                <span style={{ fontSize: '14px', fontFamily: 'SF Pro Display', fontWeight: '500' }}>Ongoing</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="w-4 h-4 rounded-full" style={{ backgroundColor: '#F97316' }}></div>
                                <span style={{ fontSize: '14px', fontFamily: 'SF Pro Display', fontWeight: '500' }}>Hold</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="w-4 h-4 rounded-full" style={{ backgroundColor: '#FF0000' }}></div>
                                <span style={{ fontSize: '14px', fontFamily: 'SF Pro Display', fontWeight: '500' }}>Closed</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Sidebar */}
            <Sidebar />

            {/* Konten Utama */}
            <div className="flex-1 ml-[267px] flex flex-col h-screen overflow-hidden bg-[#E6F2F1]">
                <div className="p-8 pb-4">
                    {/* Judul Halaman */}
                    <h1 className="text-4xl font-bold text-gray-800 mb-6">Resources</h1>

                    {/* Toolbar */}
                    <div className="flex items-center justify-between mb-6">
                        {/* Kiri: Pencarian */}
                        <div className="relative">
                            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            <input
                                type="text"
                                placeholder="Find resources..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="pl-10 pr-4 py-2 w-80 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#CAF0F8]"
                            />
                        </div>

                        {/* Kanan: Filter */}
                        <div className="flex items-center gap-4">
                            {/* Tab Filter Status */}
                            <div className="flex bg-white rounded-lg p-1 shadow-sm border border-gray-100">
                                {['all', 'available', 'assigned'].map((status) => (
                                    <button
                                        key={status}
                                        onClick={() => setActiveFilter(status)}
                                        className={`px-6 py-2 rounded-md font-bold transition-colors ${activeFilter === status
                                            ? 'bg-[#CAF0F8] text-black shadow-md'
                                            : 'text-gray-500 hover:bg-gray-100'
                                            }`}
                                        style={{ textTransform: 'capitalize' }}
                                    >
                                        {status}
                                    </button>
                                ))}
                            </div>
                            {/* Pemilih Satu Tanggal */}
                            <input
                                type="date"
                                value={dateFilter}
                                onChange={handleDateFilterChange}
                                className="px-4 py-2 bg-white text-gray-700 rounded-lg font-bold border border-gray-200 hover:bg-gray-50 transition-colors"
                            />

                            {/* Dropdown Filter Role */}
                            <div className="relative">
                                <select
                                    value={roleFilter}
                                    onChange={(e) => setRoleFilter(e.target.value)}
                                    className="px-4 py-2 pr-8 bg-white text-gray-700 rounded-lg font-bold border border-gray-200 hover:bg-gray-50 transition-colors appearance-none cursor-pointer"
                                    style={{ minWidth: '150px' }}
                                >
                                    <option value="all">All Roles</option>
                                    <option value="Team Lead">Team Lead</option>
                                    <option value="Backend Developer">Backend Developer</option>
                                    <option value="Frontend Developer">Frontend Developer</option>
                                    <option value="Quality Assurance">Quality Assurance</option>
                                </select>
                                <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                                </svg>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Tabel */}
                <div className="px-8 pb-8 flex-1 flex flex-col min-h-0">
                    <div className="bg-white rounded-xl shadow-sm overflow-hidden flex flex-col" style={{ maxHeight: 'calc(100vh - 260px)' }}>
                        {isLoading ? (
                            <div className="p-8 text-center text-gray-500">Loading...</div>
                        ) : (
                            <div className="overflow-y-auto flex-1 custom-scrollbar">
                                <table className="w-full relative">
                                    <thead className="sticky top-0 z-10 bg-[#CAF0F8] shadow-sm">
                                        <tr className="border-b border-gray-200">
                                            <th className="text-left py-4 px-6 font-bold text-black bg-[#CAF0F8]">Name</th>
                                            <th className="text-left py-4 px-6 font-bold text-black bg-[#CAF0F8]">Level</th>
                                            <th className="text-left py-4 px-6 font-bold text-black bg-[#CAF0F8]">Email</th>
                                            <th className="text-left py-4 px-6 font-bold text-black bg-[#CAF0F8]">Reporting Manager</th>
                                            <th className="text-left py-4 px-6 font-bold text-black bg-[#CAF0F8]">Status</th>
                                            <th className="text-center py-4 px-6 font-bold text-black bg-[#CAF0F8]">Detail</th>
                                            <th className="text-right py-4 px-6 font-bold text-black bg-[#CAF0F8]"></th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredResources.length === 0 ? (
                                            <tr>
                                                <td colSpan="7" className="py-8 text-center text-gray-500">
                                                    No resources found
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredResources.map((resource) => (
                                                <tr
                                                    key={resource.resourceId}
                                                    className="border-b border-gray-100 hover:bg-gray-50 transition-colors"
                                                >
                                                    <td className="py-4 px-6">
                                                        <span className="font-bold text-gray-800">
                                                            {resource.resourceName}
                                                        </span>
                                                    </td>
                                                    <td className="py-4 px-6">
                                                        <span className="px-2 py-1 rounded-md font-bold text-xs bg-gray-100 text-gray-700">
                                                            {resource.level || 'ABT'}
                                                        </span>
                                                    </td>
                                                    <td className="py-4 px-6 text-gray-600" style={{ fontSize: '13px' }}>{resource.email}</td>
                                                    <td className="py-4 px-6" style={{ fontSize: '13px' }}>
                                                        {resource.reportingManagerName
                                                            ? <span className="text-gray-700">{resource.reportingManagerName}</span>
                                                            : <span className="text-gray-400 italic">Not set</span>}
                                                    </td>
                                                    <td className="py-4 px-6">
                                                        <StatusBadge status={resource.status} />
                                                    </td>
                                                    <td className="py-4 px-6 text-center">
                                                        <button
                                                            onClick={() => handleViewTrackRecord(resource)}
                                                            className="inline-flex items-center gap-1 text-gray-600 hover:text-[#0059FF] transition-colors"
                                                        >
                                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                            </svg>
                                                            <span style={{ fontSize: '15px' }}>View Detail</span>
                                                        </button>
                                                    </td>
                                                    <td className="py-4 px-6 text-right">
                                                        <button
                                                            onClick={() => handleAssignToProject(resource)}
                                                            className="px-4 py-2 bg-[#CAF0F8] text-black rounded-lg hover:bg-[#b8e8ef] transition-colors font-bold"
                                                            style={{ fontSize: '15px' }}
                                                        >
                                                            Assign to Project
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            </div>


            {/* Tooltip yang diangkat ke level atas */}
            {
                tooltipState.show && tooltipState.data && (
                    <div
                        className="fixed z-[9999] bg-white rounded-lg shadow-xl p-4 border border-gray-200 pointer-events-none animate-fade-in"
                        style={{
                            top: tooltipState.y - 120, // Geser ke atas kursor/elemen
                            left: tooltipState.x,
                            transform: 'translateX(-50%)',
                            width: '300px',
                            fontFamily: 'SF Pro Display'
                        }}
                    >
                        <div className="space-y-2">
                            <h4 className="font-bold text-black" style={{ fontSize: '16px' }}>{tooltipState.data.assignment.projectName}</h4>
                            <div className="text-sm text-gray-700">
                                <p><span className="font-semibold">Role:</span> {tooltipState.data.assignment.projectRole}</p>
                                <p><span className="font-semibold">Start:</span> {tooltipState.data.monthNames[tooltipState.data.startDateObj.getMonth()]} {tooltipState.data.startDateObj.getFullYear()}</p>
                                <p><span className="font-semibold">End:</span> {tooltipState.data.monthNames[tooltipState.data.endDateObj.getMonth()]} {tooltipState.data.endDateObj.getFullYear()}</p>
                                <p><span className="font-semibold">Status:</span> <span className={
                                    tooltipState.data.assignment.projectStatus === 'CLOSED' ||
                                        tooltipState.data.assignment.assignmentStatus === 'RELEASED' ||
                                        new Date(tooltipState.data.assignment.endDate) < tooltipState.data.now
                                        ? 'text-red-600 font-bold'
                                        : tooltipState.data.assignment.projectStatus === 'HOLD'
                                            ? 'text-orange-500 font-bold'
                                            : 'text-green-600 font-bold'
                                }>
                                    {tooltipState.data.assignment.projectStatus === 'CLOSED' ||
                                        tooltipState.data.assignment.assignmentStatus === 'RELEASED' ||
                                        new Date(tooltipState.data.assignment.endDate) < tooltipState.data.now
                                        ? 'CLOSED'
                                        : tooltipState.data.assignment.projectStatus}
                                </span></p>
                            </div>
                        </div>
                        {/* Panah */}
                        <div
                            className="absolute"
                            style={{
                                bottom: '-8px',
                                left: '50%',
                                transform: 'translateX(-50%)',
                                width: '0',
                                height: '0',
                                borderLeft: '8px solid transparent',
                                borderRight: '8px solid transparent',
                                borderTop: '8px solid white'
                            }}
                        ></div>
                    </div>
                )
            }
        </div>
    );
};

export default DevmanResources;
