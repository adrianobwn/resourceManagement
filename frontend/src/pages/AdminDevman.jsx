import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import StatusBadge from '../components/StatusBadge';
import Toast from '../components/Toast';
import api from '../utils/api';
import { Search, X, Eye, Trash2, AlertTriangle, Edit2 } from 'lucide-react';

const AdminDevman = () => {
    const navigate = useNavigate();
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [devManagers, setDevManagers] = useState([]);
    const [projects, setProjects] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');

    // State modal Create DevMan
    const [showCreateModal, setShowCreateModal] = useState(false);
    // Akun DevMan berasal dari resource yang sudah ada, jadi form-nya berupa pilihan.
    const [newDevMan, setNewDevMan] = useState({
        resourceId: '',
        password: ''
    });
    const [resources, setResources] = useState([]);

    // State modal Detail
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [selectedDevMan, setSelectedDevMan] = useState(null);

    // State modal Delete
    const [deleteModal, setDeleteModal] = useState({ show: false, devMan: null });
    const [restrictionModal, setRestrictionModal] = useState({ show: false, message: '', title: '' });

    // State modal Edit
    const [editModal, setEditModal] = useState({
        show: false,
        devMan: null,
        formData: { name: '', email: '' }
    });

    // State notifikasi
    const [notification, setNotification] = useState({ show: false, message: '', type: 'success' });

    useEffect(() => {
        const storedUser = localStorage.getItem('user');
        const token = localStorage.getItem('token');

        if (!token || !storedUser) {
            navigate('/');
            return;
        }

        setUser(JSON.parse(storedUser));
        fetchData();
    }, [navigate]);

    // Kunci scroll saat modal terbuka
    useEffect(() => {
        if (showCreateModal || showDetailModal || deleteModal.show || editModal.show || restrictionModal.show) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = 'unset';
        }
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, [showCreateModal, showDetailModal, deleteModal.show, editModal.show, restrictionModal.show]);

    const fetchData = async () => {
        try {
            setLoading(true);
            const [devManagersRes, projectsRes, resourcesRes] = await Promise.all([
                api.get('/users/pms'),
                api.get('/projects'),
                api.get('/resources')
            ]);

            setDevManagers(devManagersRes.data);
            setProjects(projectsRes.data);
            setResources(resourcesRes.data);
        } catch (error) {
            console.error('Error fetching data:', error);
            showNotification('Failed to fetch data', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleCreateDevMan = async () => {
        if (!newDevMan.resourceId || !newDevMan.password) {
            showNotification('Please fill all fields', 'error');
            return;
        }

        try {
            await api.post('/users/devman/assign', {
                resourceId: parseInt(newDevMan.resourceId),
                password: newDevMan.password
            });

            showNotification('Resource assigned as DevMan successfully', 'success');
            setShowCreateModal(false);
            setNewDevMan({ resourceId: '', password: '' });
            fetchData();
        } catch (error) {
            console.error('Error assigning DevMan:', error);
            showNotification(error.response?.data?.message || 'Failed to assign DevMan', 'error');
        }
    };

    const handleDeleteClick = (devMan) => {
        if (devMan.projectCount > 0) {
            setRestrictionModal({
                show: true,
                title: 'Cannot Delete DevMan',
                message: 'Cannot delete DevMan associated with existing projects. Please reassign or delete the projects first.'
            });
            return;
        }
        setDeleteModal({ show: true, devMan });
    };

    const confirmDelete = async () => {
        if (!deleteModal.devMan) return;

        try {
            await api.delete(`/users/${deleteModal.devMan.userId}`);
            showNotification('DevMan deleted successfully!', 'success');
            setDeleteModal({ show: false, devMan: null });
            fetchData();
        } catch (error) {
            console.error('Error deleting DevMan:', error);
            showNotification(error.response?.data?.message || 'Failed to delete DevMan', 'error');
        }
    };

    const handleEditClick = (devMan) => {
        setEditModal({
            show: true,
            devMan: devMan,
            formData: {
                name: devMan.name,
                email: devMan.email
            }
        });
    };

    const confirmEdit = async () => {
        if (!editModal.devMan) return;

        const isChanged = editModal.formData.name !== editModal.devMan.name ||
            editModal.formData.email !== editModal.devMan.email;

        if (!isChanged) {
            setEditModal({ show: false, devMan: null, formData: { name: '', email: '' } });
            return;
        }

        try {
            await api.put(`/users/${editModal.devMan.userId}`, editModal.formData);
            showNotification('DevMan updated successfully', 'success');
            setEditModal({ show: false, devMan: null, formData: { name: '', email: '' } });
            fetchData();
        } catch (error) {
            console.error('Error updating DevMan:', error);
            showNotification(error.response?.data?.message || 'Failed to update DevMan', 'error');
        }
    };

    const showNotification = (message, type = 'success') => {
        setNotification({ show: true, message, type });
        setTimeout(() => setNotification({ show: false, message: '', type: 'success' }), 4000);
    };

    const closeNotification = () => {
        setNotification({ show: false, message: '', type: 'success' });
    };

    const getDevManStatus = (devManId) => {
        const activeProjects = projects.filter(p =>
            p.devManId === devManId && (p.status === 'ONGOING' || p.status === 'HOLD')
        );
        // Kalimatnya sama dengan Resources: ASSIGNED jika sedang memegang proyek.
        return activeProjects.length > 0 ? 'ASSIGNED' : 'AVAILABLE';
    };

    const getDevManProjects = (devManId) => {
        return projects.filter(p =>
            p.devManId === devManId && (p.status === 'ONGOING' || p.status === 'HOLD')
        );
    };

    const handleViewDetail = (devMan) => {
        const devManProjects = getDevManProjects(devMan.userId);
        setSelectedDevMan({ ...devMan, activeProjects: devManProjects });
        setShowDetailModal(true);
    };

    const filteredDevManagers = devManagers.filter(devMan => {
        const matchesSearch = devMan.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            devMan.email.toLowerCase().includes(searchQuery.toLowerCase());

        // Periksa ketersediaan berdasarkan proyek aktif
        const devManProjects = getDevManProjects(devMan.userId);
        const hasActiveProjects = devManProjects.length > 0;
        let matchesStatus = true;
        if (statusFilter === 'available') {
            matchesStatus = !hasActiveProjects;
        } else if (statusFilter === 'assigned') {
            matchesStatus = hasActiveProjects;
        }

        return matchesSearch && matchesStatus;
    });

    return (
        <div className="flex min-h-screen bg-[#E6F2F1] font-['SF_Pro_Display']">
            <Sidebar />

            {/* Notifikasi Toast */}
            <Toast
                show={notification.show}
                message={notification.message}
                type={notification.type}
                onClose={closeNotification}
                closing={notification.closing}
            />
            <div className="flex-1 ml-[267px] flex flex-col h-screen overflow-hidden bg-[#E6F2F1]">
                <div className="p-8 pb-4">
                    <h1 className="text-4xl font-bold text-gray-800 mb-6">DevMan Management</h1>

                    {/* Toolbar */}
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-4">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="Find DevMan..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="pl-10 pr-4 py-2 w-80 bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#00B4D8] font-medium"
                                />
                            </div>
                            <div className="relative">
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    className="appearance-none bg-white border border-gray-200 rounded-lg px-4 py-2 pr-10 focus:outline-none focus:ring-2 focus:ring-[#00B4D8] font-medium text-gray-700 cursor-pointer"
                                >
                                    <option value="all">All Status</option>
                                    <option value="available">Available</option>
                                    <option value="assigned">Assigned</option>
                                </select>
                                <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                                </svg>
                            </div>
                        </div>
                        <button
                            onClick={() => setShowCreateModal(true)}
                            className="bg-[#CAF0F8] text-black px-6 py-2.5 rounded-xl font-bold hover:bg-[#b8e8ef] transition-colors shadow-sm"
                        >
                            + Create DevMan
                        </button>
                    </div>
                </div>

                {/* Tabel */}
                <div className="px-8 pb-8 flex-1 flex flex-col min-h-0">
                    <div className="bg-white rounded-xl shadow-sm overflow-hidden flex flex-col" style={{ maxHeight: 'calc(100vh - 260px)' }}>
                        {loading ? (
                            <div className="p-8 text-center text-gray-500">Loading...</div>
                        ) : (
                            <div className="overflow-y-auto flex-1 custom-scrollbar">
                                <table className="w-full relative">
                                    <thead className="sticky top-0 z-10 bg-[#CAF0F8] shadow-sm">
                                        <tr className="border-b border-gray-200">
                                            <th className="text-left py-4 px-6 font-bold text-gray-700 bg-[#CAF0F8]">Name</th>
                                            <th className="text-left py-4 px-6 font-bold text-gray-700 bg-[#CAF0F8]">Email</th>
                                            <th className="text-center py-4 px-6 font-bold text-gray-700 bg-[#CAF0F8]">Status</th>
                                            <th className="text-center py-4 px-6 font-bold text-gray-700 bg-[#CAF0F8]">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredDevManagers.length === 0 ? (
                                            <tr>
                                                <td colSpan="4" className="py-8 text-center text-gray-500">
                                                    No DevMan found
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredDevManagers.map(devMan => (
                                                <tr key={devMan.userId} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                                                    <td className="py-4 px-6 font-bold text-gray-800">{devMan.name}</td>
                                                    <td className="py-4 px-6 text-gray-600">{devMan.email}</td>
                                                    <td className="py-4 px-6 text-center">
                                                        <StatusBadge
                                                            status={getDevManStatus(devMan.userId)}
                                                            className="text-xs"
                                                        />
                                                    </td>
                                                    <td className="py-4 px-6 text-center">
                                                        <div className="flex items-center justify-center gap-10">
                                                            <button
                                                                onClick={() => handleViewDetail(devMan)}
                                                                className="text-gray-600 hover:text-[#0059FF] font-medium flex items-center justify-center gap-1"
                                                            >
                                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                                </svg>
                                                                <span style={{ fontSize: '15px' }}>View Detail</span>
                                                            </button>
                                                            <button
                                                                onClick={() => handleDeleteClick(devMan)}
                                                                className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                                                title="Delete DevMan"
                                                            >
                                                                <Trash2 size={20} />
                                                            </button>
                                                            <button
                                                                onClick={() => handleEditClick(devMan)}
                                                                className="p-2 text-[#00B4D8] hover:bg-blue-50 rounded-lg transition-colors"
                                                                title="Edit DevMan"
                                                            >
                                                                <Edit2 size={20} />
                                                            </button>
                                                        </div>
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

            {/* Modal Create DevMan */}
            {showCreateModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-white rounded-2xl w-[500px] animate-scale-in">
                        <div className="flex justify-between items-center px-8 py-6 border-b border-gray-100">
                            <h2 className="text-2xl font-bold">Assign DevMan</h2>
                            <button onClick={() => setShowCreateModal(false)} className="text-gray-400 hover:text-gray-600">
                                <X className="w-6 h-6" />
                            </button>
                        </div>
                        <div className="p-8 space-y-6">
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Resource</label>
                                <select
                                    value={newDevMan.resourceId}
                                    onChange={(e) => setNewDevMan({ ...newDevMan, resourceId: e.target.value })}
                                    className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#00B4D8] outline-none"
                                >
                                    <option value="">Select resource</option>
                                    {resources.map(r => (
                                        <option key={r.resourceId} value={r.resourceId}>
                                            {r.resourceName} ({r.level}) — {r.email}
                                        </option>
                                    ))}
                                </select>
                                <p className="text-gray-500 mt-2 text-xs">
                                    The resource is removed from Resources and released from any active project.
                                </p>
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Password</label>
                                <input
                                    type="password"
                                    value={newDevMan.password}
                                    onChange={(e) => setNewDevMan({ ...newDevMan, password: e.target.value })}
                                    className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#00B4D8] outline-none"
                                    placeholder="••••••••"
                                />
                            </div>
                            <button
                                onClick={handleCreateDevMan}
                                disabled={!newDevMan.resourceId || !newDevMan.password}
                                className="w-full py-3 bg-[#CAF0F8] text-black font-bold rounded-lg hover:bg-[#b8e8ef] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                Assign as DevMan
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Detail */}
            {showDetailModal && selectedDevMan && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-white rounded-2xl w-[600px] animate-scale-in">
                        <div className="flex justify-between items-center px-8 py-6 border-b border-gray-100">
                            <div>
                                <h2 className="text-2xl font-bold">{selectedDevMan.name}</h2>
                                <p className="text-gray-500">{selectedDevMan.email}</p>
                            </div>
                            <button onClick={() => setShowDetailModal(false)} className="text-gray-400 hover:text-gray-600">
                                <X className="w-6 h-6" />
                            </button>
                        </div>
                        <div className="p-8 pb-0">
                            <h3 className="font-bold text-lg mb-4">Active Projects ({selectedDevMan.activeProjects.length})</h3>
                        </div>
                        <div className="px-8 pb-4 max-h-[60vh] overflow-y-auto custom-scrollbar">
                            {selectedDevMan.activeProjects.length === 0 ? (
                                <p className="text-gray-500 italic">No active projects currently.</p>
                            ) : (
                                <div className="space-y-3">
                                    {selectedDevMan.activeProjects.map(proj => (
                                        <div key={proj.projectId} className="p-4 bg-[#F8FBFC] rounded-lg border border-gray-100">
                                            <div className="flex justify-between items-start">
                                                <div>
                                                    <h4 className="font-bold text-gray-800">{proj.projectName}</h4>
                                                    <p className="text-sm text-gray-500">{proj.clientName}</p>
                                                </div>
                                                <span
                                                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${proj.status === 'ONGOING' ? 'bg-green-100 text-green-600' : 'bg-yellow-100 text-yellow-600'
                                                        }`}
                                                >
                                                    {proj.status.replace('', '')}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                        <div className="px-8 pb-8 pt-4">
                            <button
                                onClick={() => setShowDetailModal(false)}
                                className="w-full py-2 bg-gray-100 font-bold rounded-lg hover:bg-gray-200 transition-colors"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* Modal Edit DevMan */}
            {editModal.show && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-white rounded-2xl w-[500px] animate-scale-in">
                        <div className="flex justify-between items-center px-8 py-6 border-b border-gray-100">
                            <h2 className="text-2xl font-bold">Edit DevMan</h2>
                            <button onClick={() => setEditModal({ show: false, devMan: null, formData: { name: '', email: '' } })} className="text-gray-400 hover:text-gray-600">
                                <X className="w-6 h-6" />
                            </button>
                        </div>
                        <div className="p-8 space-y-6">
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Full Name</label>
                                <input
                                    type="text"
                                    value={editModal.formData.name}
                                    onChange={(e) => setEditModal({ ...editModal, formData: { ...editModal.formData, name: e.target.value } })}
                                    className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#00B4D8] outline-none"
                                    placeholder="Enter full name"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Email Address</label>
                                <input
                                    type="email"
                                    value={editModal.formData.email}
                                    onChange={(e) => setEditModal({ ...editModal, formData: { ...editModal.formData, email: e.target.value } })}
                                    className="w-full px-4 py-3 border border-gray-200 rounded-lg focus:ring-2 focus:ring-[#00B4D8] outline-none"
                                    placeholder="name@company.com"
                                />
                            </div>
                            <button
                                onClick={confirmEdit}
                                disabled={!editModal.formData.name || !editModal.formData.email}
                                className="w-full py-3 bg-[#CAF0F8] text-black font-bold rounded-lg hover:bg-[#b8e8ef] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                            >
                                Save Changes
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* Modal Konfirmasi Hapus */}
            {deleteModal.show && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 animate-fade-in">
                    <div className="bg-[#F5F5F5] rounded-2xl p-8 w-[400px] flex flex-col items-center animate-scale-in">
                        <div className="mb-4">
                            <AlertTriangle className="w-16 h-16 text-[#FBCD3F]" fill="#FBCD3F" stroke="#ffffff" />
                        </div>
                        <h2 className="text-3xl font-bold text-black mb-2 text-center" style={{ fontFamily: 'SF Pro Display' }}>Are you sure?</h2>
                        <p className="text-black text-center mb-8" style={{ fontFamily: 'SF Pro Display' }}>
                            You will not be able to recover this DevMan
                        </p>
                        <div className="flex gap-4 w-full">
                            <button
                                onClick={() => setDeleteModal({ show: false, devMan: null })}
                                className="flex-1 py-3 bg-[#D9D9D9] text-black rounded-xl font-bold hover:bg-gray-300 transition-colors"
                                style={{ fontFamily: 'SF Pro Display' }}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmDelete}
                                className="flex-1 py-3 bg-[#FF0000] text-white rounded-xl font-bold hover:bg-red-600 transition-colors"
                                style={{ fontFamily: 'SF Pro Display' }}
                            >
                                Yes, delete it!
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Pembatasan */}
            {restrictionModal.show && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 animate-in fade-in duration-200">
                    <div className="bg-[#F5F5F5] rounded-2xl p-8 w-[400px] flex flex-col items-center animate-scale-in">
                        <div className="mb-6 flex justify-center">
                            <AlertTriangle className="w-16 h-16 text-[#FBCD3F]" fill="#FBCD3F" stroke="#ffffff" />
                        </div>
                        <h2 className="text-2xl font-bold text-gray-800 text-center mb-4" style={{ fontFamily: 'SF Pro Display' }}>
                            {restrictionModal.title}
                        </h2>
                        <p className="text-gray-600 text-center mb-8 font-medium leading-relaxed">
                            {restrictionModal.message}
                        </p>
                        <button
                            onClick={() => setRestrictionModal({ ...restrictionModal, show: false })}
                            className="w-full py-4 bg-[#D9D9D9] hover:bg-gray-300 text-black rounded-2xl font-bold transition-all duration-200"
                            style={{ fontFamily: 'SF Pro Display' }}
                        >
                            I Understand
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminDevman;

