
import { db, ref, get } from './firebase_config.js';

/**
 * Fungsi untuk menghitung rekapitulasi keuangan SPP dalam satu tahun.
 * Menghasilkan data pendapatan, jumlah siswa lunas/nunggak, 
 * serta daftar detail nama siswa per bulan.
 */
export async function hitungKeuanganTahunan(tahun) {
    const daftarBulan = [
        "Januari", "Februari", "Maret", "April", 
        "Mei", "Juni", "Juli", "Agustus", 
        "September", "Oktober", "November", "Desember"
    ];
    let biayaSPP = 40000;
    let laporan = {};

    try {
        const configSnap = await get(ref(db, 'system_settings'));
        if (configSnap.exists()) {
            const nominal = parseInt(configSnap.val().spp_amount, 10);
            if (!Number.isNaN(nominal) && nominal > 0) biayaSPP = nominal;
        }
    } catch (error) {
        console.warn('Nominal SPP memakai default karena pengaturan belum tersedia:', error);
    }

    try {
        // 1. Ambil data semua pemain (Master Data)
        const playersSnap = await get(ref(db, 'players'));
        // 2. Ambil data pembayaran pada tahun yang dipilih
        const paymentsSnap = await get(ref(db, `spp_payments/${tahun}`));
        
        const players = playersSnap.exists() ? playersSnap.val() : {};
        const payments = paymentsSnap.exists() ? paymentsSnap.val() : {};

        // Loop melalui setiap bulan untuk menyusun laporan
        daftarBulan.forEach(bulan => {
            let pendapatanBulan = 0;
            let sudahBayarCount = 0;
            let belumBayarCount = 0;
            let siswaLunas = [];
            let daftarMenunggak = [];

            // Data pembayaran khusus untuk bulan ini
            const paymentBulanIni = payments[bulan] || {};

            // Cek setiap siswa yang terdaftar di sistem
            Object.keys(players).forEach(uid => {
                const namaSiswa = players[uid].nama;
                const infoSiswa = { 
                    uid: uid, 
                    nama: namaSiswa, 
                    kelas: players[uid].posisi || 'Siswa',
                    posisi: players[uid].posisi || 'Siswa'
                };

                // Cek apakah UID siswa ada di data pembayaran bulan ini
                if (paymentBulanIni[uid]) {
                    pendapatanBulan += biayaSPP;
                    sudahBayarCount++;
                    // Tambahkan ke daftar lunas untuk fitur 'Kelola' Admin
                    siswaLunas.push({ 
                        ...infoSiswa, 
                        metode: paymentBulanIni[uid].metode || 'WhatsApp',
                        timestamp: paymentBulanIni[uid].timestamp
                    });
                } else {
                    belumBayarCount++;
                    // Tambahkan ke daftar menunggak
                    daftarMenunggak.push(infoSiswa);
                }
            });

            // Masukkan hasil perhitungan bulan ini ke objek laporan utama
            laporan[bulan] = {
                totalUang: pendapatanBulan,
                sudahBayar: sudahBayarCount,
                belumBayar: belumBayarCount,
                siswaLunas: siswaLunas, // WAJIB ADA AGAR MODAL ADMIN BISA MENAMPILKAN TOMBOL HAPUS
                daftarMenunggak: daftarMenunggak,
                persentase: sudahBayarCount + belumBayarCount > 0 
                    ? Math.round((sudahBayarCount / (sudahBayarCount + belumBayarCount)) * 100) 
                    : 0
            };
        });

        return laporan;

    } catch (error) {
        console.error("Error pada sistem hitungKeuanganTahunan:", error);
        // Return object kosong untuk setiap bulan
        const emptyReport = {};
        daftarBulan.forEach(bulan => {
            emptyReport[bulan] = {
                totalUang: 0,
                sudahBayar: 0,
                belumBayar: 0,
                siswaLunas: [],
                daftarMenunggak: [],
                persentase: 0
            };
        });
        return emptyReport;
    }
}

/**
 * Fungsi untuk menghitung statistik kehadiran bulanan
 */
export async function hitungStatistikKehadiran(tahun, bulan) {
    try {
        const attendanceSnap = await get(ref(db, `attendance`));
        let hadirCount = 0;
        let totalSiswa = 0;
        
        if (attendanceSnap.exists()) {
            const attendance = attendanceSnap.val();
            
            // Hitung total siswa
            const playersSnap = await get(ref(db, 'players'));
            totalSiswa = playersSnap.exists() ? Object.keys(playersSnap.val()).length : 0;
            
            // Hitung kehadiran untuk bulan tertentu
            Object.keys(attendance).forEach(date => {
                const dateObj = new Date(date);
                if (dateObj.getFullYear() === tahun && 
                    dateObj.getMonth() === bulan) {
                    hadirCount += Object.values(attendance[date] || {}).filter(item => item && item.status === 'Hadir').length;
                }
            });
        }
        
        return {
            hadir: hadirCount,
            total: totalSiswa,
            persentase: totalSiswa > 0 ? Math.round((hadirCount / totalSiswa) * 100) : 0
        };
    } catch (error) {
        console.error("Error menghitung statistik kehadiran:", error);
        return { hadir: 0, total: 0, persentase: 0 };
    }
}

/**
 * Fungsi untuk menghitung rata-rata nilai semua siswa
 */
export async function hitungRataRataNilai() {
    try {
        const reportsSnap = await get(ref(db, 'reports'));
        let totalTeknik = 0;
        let totalFisik = 0;
        let totalTaktik = 0;
        let totalMental = 0;
        let count = 0;
        
        if (reportsSnap.exists()) {
            const reports = reportsSnap.val();
            
            Object.values(reports).forEach(report => {
                totalTeknik += report.teknik || 0;
                totalFisik += report.fisik || 0;
                totalTaktik += report.taktik || 0;
                totalMental += report.mental || 0;
                count++;
            });
        }
        
        return count > 0 ? {
            teknik: Math.round(totalTeknik / count),
            fisik: Math.round(totalFisik / count),
            taktik: Math.round(totalTaktik / count),
            mental: Math.round(totalMental / count),
            rataRata: Math.round((totalTeknik + totalFisik + totalTaktik + totalMental) / (count * 4))
        } : {
            teknik: 0,
            fisik: 0,
            taktik: 0,
            mental: 0,
            rataRata: 0
        };
    } catch (error) {
        console.error("Error menghitung rata-rata nilai:", error);
        return { teknik: 0, fisik: 0, taktik: 0, mental: 0, rataRata: 0 };
    }
}
