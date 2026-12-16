import React, { useEffect, useState } from 'react';
import api from '../utils/api';

// Tombol "Mulai" untuk sesi kuesioner: mengembalikan data ke kondisi awal.
// Hanya tampil bila server menyalakan mode demo (APP_DEMO_ENABLED=true).
const DemoResetButton = ({ onDone, onMessage }) => {
    const [enabled, setEnabled] = useState(false);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        api.get('/demo/status')
            .then(({ data }) => setEnabled(!!data.enabled))
            .catch(() => setEnabled(false));
    }, []);

    if (!enabled) return null;

    const handleClick = async () => {
        if (loading) return;
        if (!window.confirm('Data akan dikembalikan ke kondisi awal. Lanjutkan?')) return;
        setLoading(true);
        try {
            await api.post('/demo/reset');
            if (onDone) await onDone();
            if (onMessage) onMessage('Data siap', 'success');
        } catch (error) {
            const pesan = error.response?.data?.message || 'Gagal mengembalikan data';
            if (onMessage) onMessage(pesan, 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <button
            onClick={handleClick}
            disabled={loading}
            className="px-6 py-2 rounded-lg bg-[#025D66] text-white font-bold hover:bg-[#014a52] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        >
            {loading ? 'Memuat...' : 'Mulai'}
        </button>
    );
};

export default DemoResetButton;
