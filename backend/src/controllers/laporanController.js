const { Op } = require('sequelize');
const BaseController = require('./BaseController');
const { Anggota, Simpanan, Pinjaman, Angsuran, User } = require('../models');

class LaporanController extends BaseController {
  constructor() {
    super();
    this.laporanAnggota = this.laporanAnggota.bind(this);
    this.laporanAnggotaKeluar = this.laporanAnggotaKeluar.bind(this);
    this.laporanSimpanan = this.laporanSimpanan.bind(this);
    this.laporanPinjaman = this.laporanPinjaman.bind(this);
    this.laporanAngsuran = this.laporanAngsuran.bind(this);
  }

  #parseTahun(tahunParam) {
    if (!tahunParam || tahunParam === 'semua' || tahunParam === 'all') return null;
    const parsed = parseInt(String(tahunParam), 10);
    if (isNaN(parsed) || parsed < 1980 || parsed > 2100) return null;
    return parsed;
  }

  /**
   * Laporan Anggota (dengan breakdown PNS vs Non-PNS & filter Tahun Buku)
   */
  async laporanAnggota(req, res) {
    try {
      const { status, status_kepegawaian, tahun } = req.query;
      const tahunBuku = this.#parseTahun(tahun);

      const where = {};
      if (status) where.status_keanggotaan = status;
      if (status_kepegawaian && ['pns', 'non_pns'].includes(status_kepegawaian)) {
        where.status_kepegawaian = status_kepegawaian;
      }

      if (tahunBuku) {
        const endOfYear = `${tahunBuku}-12-31`;
        where[Op.or] = [
          { tanggal_bergabung: { [Op.lte]: endOfYear } },
          { tanggal_bergabung: null }
        ];
      }

      const anggota = await Anggota.findAll({
        where,
        include: [{ model: User, as: 'user', attributes: ['email'] }],
        order: [
          ['no_anggota', 'ASC'],
          ['nama_lengkap', 'ASC']
        ]
      });

      const aktifWhere = { status_keanggotaan: 'aktif' };
      if (tahunBuku) {
        const endOfYear = `${tahunBuku}-12-31`;
        aktifWhere[Op.or] = [
          { tanggal_bergabung: { [Op.lte]: endOfYear } },
          { tanggal_bergabung: null }
        ];
      }

      const [totalAktif, totalPns, totalNonPns, totalMenungguBayar, totalMenungguVerif, totalNonAktif, total] = await Promise.all([
        Anggota.count({ where: aktifWhere }),
        Anggota.count({ where: { ...aktifWhere, status_kepegawaian: 'pns' } }),
        Anggota.count({ where: { ...aktifWhere, status_kepegawaian: 'non_pns' } }),
        Anggota.count({ where: { status_keanggotaan: 'menunggu_pembayaran' } }),
        Anggota.count({ where: { status_keanggotaan: 'menunggu_verifikasi' } }),
        Anggota.count({ where: { status_keanggotaan: { [Op.in]: ['mengundurkan_diri', 'nonaktif'] } } }),
        Anggota.count({ where })
      ]);

      return this._sendSuccess(res, {
        tahun_buku: tahunBuku,
        anggota,
        summary: {
          totalAktif,
          totalPns,
          totalNonPns,
          totalMenunggu: totalMenungguBayar + totalMenungguVerif,
          totalNonAktif,
          total
        }
      });
    } catch (error) {
      console.error('Laporan anggota error:', error);
      return this._sendError(res, error);
    }
  }

  /**
   * Laporan Anggota Koperasi yang Keluar (Format RAT Hal. 18)
   */
  async laporanAnggotaKeluar(req, res) {
    try {
      const { tahun } = req.query;
      const tahunBuku = this.#parseTahun(tahun);

      const where = {
        [Op.or]: [
          { status_keanggotaan: { [Op.in]: ['mengundurkan_diri', 'nonaktif'] } },
          { tanggal_keluar: { [Op.ne]: null } }
        ]
      };

      if (tahunBuku) {
        where.tanggal_keluar = {
          [Op.between]: [`${tahunBuku}-01-01`, `${tahunBuku}-12-31`]
        };
      }

      const anggotaKeluar = await Anggota.findAll({
        where,
        attributes: [
          'anggota_id',
          'no_anggota',
          'nama_lengkap',
          'nip_nik',
          'status_kepegawaian',
          'status_keanggotaan',
          'tanggal_bergabung',
          'tanggal_keluar'
        ],
        order: [
          ['tanggal_keluar', 'ASC'],
          ['nama_lengkap', 'ASC']
        ]
      });

      const totalPns = anggotaKeluar.filter(a => a.status_kepegawaian === 'pns').length;
      const totalNonPns = anggotaKeluar.filter(a => a.status_kepegawaian === 'non_pns').length;

      return this._sendSuccess(res, {
        tahun_buku: tahunBuku,
        anggotaKeluar,
        summary: {
          totalKeluar: anggotaKeluar.length,
          totalPns,
          totalNonPns
        }
      });
    } catch (error) {
      console.error('Laporan anggota keluar error:', error);
      return this._sendError(res, error);
    }
  }

  /**
   * Laporan Simpanan (Rekap per Anggota per 31 Desember Tahun Buku — Format RAT Hal. 9-12 + Detail Transaksi)
   */
  async laporanSimpanan(req, res) {
    try {
      const { jenis, periode_dari, periode_sampai, tahun } = req.query;
      const tahunBuku = this.#parseTahun(tahun);

      const where = { status: 'lunas' };
      if (jenis && ['pokok', 'wajib'].includes(jenis)) {
        where.jenis = jenis;
      }

      if (periode_dari && periode_sampai) {
        where.periode = { [Op.between]: [periode_dari, periode_sampai] };
      } else if (tahunBuku) {
        const endOfYearDate = new Date(`${tahunBuku}-12-31T23:59:59.999Z`);
        const endPeriode = `${tahunBuku}-12`;
        where[Op.or] = [
          { periode: { [Op.lte]: endPeriode } },
          {
            periode: null,
            tanggal_pembayaran: { [Op.lte]: endOfYearDate }
          }
        ];
      }

      const simpanan = await Simpanan.findAll({
        where,
        include: [{
          model: Anggota,
          as: 'anggota',
          attributes: ['anggota_id', 'nama_lengkap', 'no_anggota', 'status_kepegawaian', 'status_keanggotaan']
        }],
        order: [['tanggal_pembayaran', 'DESC']]
      });

      const rekapMap = new Map();
      let totalPokok = 0;
      let totalWajib = 0;

      for (const s of simpanan) {
        const nominal = parseFloat(s.jumlah || 0);
        const anggotaId = s.anggota_id;

        if (!rekapMap.has(anggotaId)) {
          rekapMap.set(anggotaId, {
            anggota_id: anggotaId,
            no_anggota: s.anggota?.no_anggota || '-',
            nama_lengkap: s.anggota?.nama_lengkap || '-',
            status_kepegawaian: s.anggota?.status_kepegawaian || '-',
            simpanan_pokok: 0,
            simpanan_wajib: 0,
            total_simpanan: 0
          });
        }

        const row = rekapMap.get(anggotaId);
        if (s.jenis === 'pokok') {
          row.simpanan_pokok += nominal;
          totalPokok += nominal;
        } else if (s.jenis === 'wajib') {
          row.simpanan_wajib += nominal;
          totalWajib += nominal;
        }
        row.total_simpanan = row.simpanan_pokok + row.simpanan_wajib;
      }

      const rekapAnggota = Array.from(rekapMap.values()).sort((a, b) => {
        if (a.no_anggota !== '-' && b.no_anggota !== '-') {
          return a.no_anggota.localeCompare(b.no_anggota, 'id', { numeric: true });
        }
        return a.nama_lengkap.localeCompare(b.nama_lengkap, 'id');
      });

      return this._sendSuccess(res, {
        tahun_buku: tahunBuku,
        rekapAnggota,
        simpanan,
        summary: {
          totalPokok,
          totalWajib,
          grandTotal: totalPokok + totalWajib,
          jumlahAnggota: rekapAnggota.length
        }
      });
    } catch (error) {
      console.error('Laporan simpanan error:', error);
      return this._sendError(res, error);
    }
  }

  /**
   * Laporan Pinjaman & Piutang Anggota (Format RAT Hal. 7 & 13: Sisa Pinjaman + Breakdown PNS vs Non-PNS)
   */
  async laporanPinjaman(req, res) {
    try {
      const { status, tahun, status_kepegawaian } = req.query;
      const tahunBuku = this.#parseTahun(tahun);

      const where = {};
      if (status) where.status = status;
      if (tahunBuku) {
        where.tanggal_pengajuan = {
          [Op.lte]: new Date(`${tahunBuku}-12-31T23:59:59.999Z`)
        };
      }

      const anggotaIncludeWhere = {};
      if (status_kepegawaian && ['pns', 'non_pns'].includes(status_kepegawaian)) {
        anggotaIncludeWhere.status_kepegawaian = status_kepegawaian;
      }

      const pinjamanRows = await Pinjaman.findAll({
        where,
        include: [
          {
            model: Anggota,
            as: 'anggota',
            attributes: ['anggota_id', 'nama_lengkap', 'no_anggota', 'status_kepegawaian'],
            where: Object.keys(anggotaIncludeWhere).length ? anggotaIncludeWhere : undefined
          },
          {
            model: Angsuran,
            as: 'angsuran',
            attributes: ['angsuran_id', 'jumlah_pokok', 'jumlah_jasa', 'total_angsuran', 'jumlah_dibayar', 'status', 'tanggal_bayar']
          }
        ],
        order: [
          [{ model: Anggota, as: 'anggota' }, 'no_anggota', 'ASC'],
          ['tanggal_pengajuan', 'DESC']
        ]
      });

      let totalPinjamanAktif = 0;
      let totalPinjamanSelesai = 0;
      let totalSisaPiutang = 0;
      let piutangPns = 0;
      let piutangNonPns = 0;
      let totalJasa = 0;

      const pinjaman = pinjamanRows.map((p) => {
        const plain = p.toJSON();
        const angsuranList = plain.angsuran || [];
        const jumlahPinjaman = parseFloat(plain.jumlah_pinjaman || 0);

        let sisaPinjaman = 0;
        let jasaDibayar = 0;

        for (const a of angsuranList) {
          const pokok = parseFloat(a.jumlah_pokok || 0);
          const jasa = parseFloat(a.jumlah_jasa || 0);

          if (a.status === 'lunas') {
            if (!tahunBuku) {
              jasaDibayar += jasa;
            } else if (a.tanggal_bayar) {
              const bayarYear = new Date(a.tanggal_bayar).getFullYear();
              if (bayarYear === tahunBuku) {
                jasaDibayar += jasa;
              }
            }
          } else if (['disetujui_ketua', 'dicairkan'].includes(plain.status)) {
            sisaPinjaman += pokok;
          }
        }

        if (['disetujui_ketua', 'dicairkan'].includes(plain.status) && angsuranList.length === 0) {
          sisaPinjaman = jumlahPinjaman;
        }

        if (['disetujui_ketua', 'dicairkan'].includes(plain.status)) {
          totalPinjamanAktif += jumlahPinjaman;
          totalSisaPiutang += sisaPinjaman;
          if (plain.anggota?.status_kepegawaian === 'pns') {
            piutangPns += sisaPinjaman;
          } else if (plain.anggota?.status_kepegawaian === 'non_pns') {
            piutangNonPns += sisaPinjaman;
          }
        } else if (plain.status === 'selesai') {
          totalPinjamanSelesai += jumlahPinjaman;
        }

        totalJasa += jasaDibayar;
        delete plain.angsuran;

        return {
          ...plain,
          sisa_pinjaman: Math.round(sisaPinjaman),
          jasa_dibayar: Math.round(jasaDibayar)
        };
      });

      const piutangAnggota = pinjaman.filter(
        (p) => ['disetujui_ketua', 'dicairkan'].includes(p.status) && p.sisa_pinjaman > 0
      );

      return this._sendSuccess(res, {
        tahun_buku: tahunBuku,
        pinjaman,
        piutangAnggota,
        summary: {
          totalPinjamanAktif: Math.round(totalPinjamanAktif),
          totalPinjamanSelesai: Math.round(totalPinjamanSelesai),
          totalSisaPiutang: Math.round(totalSisaPiutang),
          piutangPns: Math.round(piutangPns),
          piutangNonPns: Math.round(piutangNonPns),
          totalJasa: Math.round(totalJasa)
        }
      });
    } catch (error) {
      console.error('Laporan pinjaman error:', error);
      return this._sendError(res, error);
    }
  }

  /**
   * Laporan Angsuran (dengan filter Tahun Buku & rincian Pokok vs Jasa)
   */
  async laporanAngsuran(req, res) {
    try {
      const { status, tahun } = req.query;
      const tahunBuku = this.#parseTahun(tahun);

      const where = {};
      if (status) where.status = status;
      if (tahunBuku) {
        const start = `${tahunBuku}-01-01`;
        const end = `${tahunBuku}-12-31`;
        where[Op.or] = [
          { jatuh_tempo: { [Op.between]: [start, end] } },
          { tanggal_bayar: { [Op.between]: [new Date(`${start}T00:00:00.000Z`), new Date(`${end}T23:59:59.999Z`)] } }
        ];
      }

      const angsuran = await Angsuran.findAll({
        where,
        include: [
          { model: Pinjaman, as: 'pinjaman', attributes: ['nomor_pinjaman'] },
          { model: Anggota, as: 'anggota_angsuran', attributes: ['nama_lengkap', 'no_anggota', 'status_kepegawaian'] }
        ],
        order: [['jatuh_tempo', 'ASC']]
      });

      let totalDiterima = 0;
      let totalPokokDiterima = 0;
      let totalJasaDiterima = 0;
      let totalBelumBayar = 0;
      let totalTerlambat = 0;

      for (const a of angsuran) {
        const total = parseFloat(a.total_angsuran || 0);
        const dibayar = parseFloat(a.jumlah_dibayar || 0);
        const pokok = parseFloat(a.jumlah_pokok || 0);
        const jasa = parseFloat(a.jumlah_jasa || 0);

        if (a.status === 'lunas') {
          totalDiterima += dibayar > 0 ? dibayar : total;
          totalPokokDiterima += pokok;
          totalJasaDiterima += jasa;
        } else if (a.status === 'sebagian') {
          // Pembayaran parsial masuk ke totalDiterima, namun tidak dialokasikan ke pokok/jasa
          // sampai ada aturan alokasi resmi koperasi atau angsuran dilunasi penuh
          totalDiterima += Math.max(0, dibayar);
          totalBelumBayar += Math.max(0, total - dibayar);
        } else if (['belum_bayar', 'terlambat'].includes(a.status)) {
          totalBelumBayar += Math.max(0, total - dibayar);
          if (a.status === 'terlambat') totalTerlambat++;
        }
      }

      return this._sendSuccess(res, {
        tahun_buku: tahunBuku,
        angsuran,
        summary: {
          totalDiterima: Math.round(totalDiterima),
          totalPokokDiterima: Math.round(totalPokokDiterima),
          totalJasaDiterima: Math.round(totalJasaDiterima),
          totalBelumBayar: Math.round(totalBelumBayar),
          totalTerlambat
        }
      });
    } catch (error) {
      console.error('Laporan angsuran error:', error);
      return this._sendError(res, error);
    }
  }
}

const laporanController = new LaporanController();
laporanController.LaporanController = LaporanController;

module.exports = laporanController;
