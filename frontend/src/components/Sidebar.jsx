import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { LayoutGrid, Folder, Users, ClipboardList, LogOut, User, Bell, RotateCcw } from 'lucide-react';
import api from '../utils/api';

const Sidebar = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const [unreadCount, setUnreadCount] = useState(0);
    const [notifCount, setNotifCount] = useState(0);

    // Halaman yang sedang dibuka dianggap sudah dibaca, jadi badge-nya langsung disembunyikan
    // tanpa menunggu polling berikutnya menyusul server.
    const notifBadge = location.pathname === '/notifications' ? 0 : notifCount;
    const activitiesBadge = location.pathname === '/activities' ? 0 : unreadCount;

    const isDevMan = user.userType && (
        user.userType.toUpperCase().includes('DEV') ||
        user.userType.toUpperCase().includes('MANAGER')
    );

    // Tentukan bagian menu menurut role pengguna
    const getSections = () => {
        const sections = [
            {
                title: 'OVERVIEW',
                items: [
                    {
                        name: 'Dashboard',
                        path: '/dashboard',
                        icon: LayoutGrid,
                    }
                ]
            },
            {
                title: 'MENU UTAMA',
                items: isDevMan ? [
                    {
                        name: 'Resources',
                        path: '/resources',
                        icon: Users,
                    },
                    {
                        name: 'Project',
                        path: '/project',
                        icon: Folder,
                    }
                ] : [
                    {
                        name: 'Project',
                        path: '/project',
                        icon: Folder,
                    },
                    {
                        name: 'Resources',
                        path: '/resources',
                        icon: Users,
                    },
                    {
                        name: 'Devman',
                        path: '/devman',
                        icon: Users,
                    }
                ]
            },
            {
                title: 'WORKFLOW & HISTORY',
                items: [
                    {
                        name: 'Activities',
                        path: '/activities',
                        icon: ClipboardList,
                        badge: activitiesBadge > 0 ? activitiesBadge : null
                    },
                    {
                        name: 'Notifications',
                        path: '/notifications',
                        icon: Bell,
                        badge: notifBadge > 0 ? notifBadge : null
                    }
                ]
            }
        ];
        return sections;
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/');
    };

    // Khusus build pengujian SUS (VITE_UJI=true): kembalikan data ke awal lalu keluar.
    const handleSelesai = async () => {
        if (!window.confirm('Selesai? Semua perubahan data akan dikembalikan ke awal dan Anda akan keluar.')) return;
        try {
            await api.post('/uji/reset');
        } catch (error) {
            alert('Gagal mengembalikan data. Beri tahu peneliti.');
            return;
        }
        handleLogout();
    };

    const isActive = (path) => location.pathname === path;

    // Badge notifikasi belum dibaca, untuk Admin dan DevMan.
    useEffect(() => {
        const fetchUnreadCount = async () => {
            try {
                const { data } = await api.get('/notifications/unread-count');
                setNotifCount(data.count || 0);
                setUnreadCount(data.activities || 0);
            } catch (error) {
                console.error('Error fetching unread notifications:', error);
            }
        };

        fetchUnreadCount();
        // ponytail: polling tiap 30 detik, ganti dengan websocket jika harus seketika
        const interval = setInterval(fetchUnreadCount, 30000);
        return () => clearInterval(interval);
    }, [location.pathname]);


    return (
        <div className="w-[267px] min-h-screen bg-[#025D66] flex flex-col justify-between fixed left-0 top-0 font-sf">
            {/* Logo */}
            <div>
                <div className="p-6 pt-8">
                    <img
                        src="/Logo.png"
                        alt="INTELEQ Logo"
                        className="h-12"
                    />
                </div>

                {/* Bagian Menu */}
                <nav className="mt-4 px-4 overflow-y-auto custom-scrollbar" style={{ maxHeight: 'calc(100vh - 180px)' }}>
                    {getSections().map((section, idx) => (
                        <div key={section.title} className={idx !== 0 ? 'mt-6' : ''}>
                            <h3 className="px-5 mb-2 text-[12px] font-bold text-[#CAF0F8]/60 uppercase tracking-wider">
                                {section.title}
                            </h3>
                            {section.items.map((item) => {
                                const IconComponent = item.icon;
                                return (
                                    <button
                                        key={item.name}
                                        onClick={() => navigate(item.path)}
                                        className={`w-full flex items-center justify-between px-5 py-3 mb-1 text-left transition-all rounded-lg text-lg font-sf ${isActive(item.path)
                                            ? 'bg-[#CAF0F8] text-black'
                                            : 'text-white hover:bg-[#CAF0F8]/20'
                                            }`}
                                    >
                                        <div className="flex items-center gap-4">
                                            <IconComponent className="w-5 h-5" />
                                            <span className="font-bold text-base">{item.name}</span>
                                        </div>
                                        {item.badge && (
                                            <span className="flex items-center justify-center w-5 h-5 text-[10px] font-bold text-white bg-red-500 rounded-full">
                                                {item.badge}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    ))}
                </nav>
            </div>

            {/* Profil Pengguna */}
            <div className="p-4 mb-4">
                {import.meta.env.VITE_UJI === 'true' && (
                    <button
                        onClick={handleSelesai}
                        className="w-full flex items-center justify-center gap-2 px-4 py-2 mb-4 rounded-lg bg-[#CAF0F8] text-black font-bold text-sm hover:bg-white transition-colors"
                    >
                        <RotateCcw className="w-4 h-4" />
                        Selesai
                    </button>
                )}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-300 rounded-full flex items-center justify-center overflow-hidden">
                            <User className="w-6 h-6 text-gray-600" />
                        </div>
                        <div className="font-sf">
                            <p className="font-bold text-white text-sm">{user.name || 'User'}</p>
                            <p className="text-[#CAF0F8] italic text-xs">{user.userType === 'DEV_MANAGER' ? 'Development Manager' : (user.userType?.replace('_', ' ') || 'Admin')}</p>
                        </div>
                    </div>
                    <button
                        onClick={handleLogout}
                        className="text-white hover:text-[#CAF0F8] transition-colors"
                        title="Logout"
                    >
                        <LogOut className="w-5 h-5" />
                    </button>
                </div>
            </div>
        </div>
    );
};

export default Sidebar;
