// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @notice Satu-satunya hal yang dibaca pintu dari IndeksCuaca: sakelar Siaga.
interface IIndeksCuacaMin {
  function siagaAktif() external view returns (bool);
}

/// @title PintuCuaca — pengecek sebelum menyetor saat indeks sedang Siaga
/// @notice Analogi: penjaga di depan pintu. Ia TIDAK memegang uang siapa pun dan tidak
///         mengantarkan uang ke mana pun. Ia hanya melihat sirene (sakelar Siaga di IndeksCuaca):
///         - sirene padam  -> silakan lewat;
///         - sirene menyala -> hanya yang sudah menandatangani "saya paham risikonya"
///           (dan tanda tangannya sudah aktif serta masih berlaku) yang boleh lewat.
///         Wallet pengguna memanggil `cek()` sebagai langkah PERTAMA dalam satu paket atomik:
///         [cek pintu, approve USDC, setor ke Aave]. Kalau `cek()` gagal, seluruh paket batal.
///
///         SYARAT BAGI APLIKASI (penting): `cek()` dan `nyatakanPahamRisiko()` HARUS dipanggil
///         LANGSUNG oleh wallet pengguna (smart wallet-nya sendiri, di dalam paket atomiknya).
///         JANGAN lewat kontrak perantara bersama seperti Multicall, router, atau relayer bersama.
///         Pintu mengenali orang dari `msg.sender`. Kalau panggilan lewat perantara, yang terlihat
///         oleh pintu adalah si perantara, sehingga SATU pernyataan oleh siapa pun lewat perantara
///         itu berlaku untuk SEMUA penggunanya. Kontrak ini tidak bisa mencegah hal itu sendiri.
/// @dev Tanpa owner/admin, tanpa upgrade, tanpa fungsi ubah aturan. Tidak punya fungsi
///      payable, tidak memanggil token apa pun, dan tidak punya cara menerima, memindahkan, atau
///      memakai dana. Satu-satunya panggilan keluar adalah membaca `siagaAktif()` dari indeks.
contract PintuCuaca {
  /// @notice Masa berlaku pernyataan paham risiko.
  uint256 public constant MASA_BERLAKU = 24 hours;
  /// @notice Pernyataan BARU baru aktif setelah jeda ini. Tujuannya: pernyataan dan setoran tidak
  ///         bisa dijadikan "satu klik" (satu paket, satu bundel, atau dua transaksi beruntun).
  uint256 public constant JEDA_AKTIF = 60 seconds;

  /// @notice Kontrak IndeksCuaca yang dibaca. Dikunci saat pemasangan.
  IIndeksCuacaMin public immutable INDEKS;

  struct Pernyataan {
    uint64 waktu; // kapan terakhir dinyatakan (detik Unix); masa berlaku dihitung dari sini
    uint64 aktifMulai; // sejak kapan pernyataan boleh dipakai (detik Unix)
  }

  mapping(address => Pernyataan) internal _pernyataan;

  /// @notice Dikirim setiap kali seseorang menyatakan paham risiko.
  event PahamRisikoDinyatakan(address indexed pengguna, uint64 waktu, uint64 aktifMulai, uint64 berlakuSampai);

  /// @notice Sirene menyala dan pemanggil belum punya pernyataan paham risiko yang bisa dipakai.
  /// @param pengguna Alamat yang dicek (pemanggil).
  /// @param aktifMulai Kapan pernyataan terakhirnya mulai aktif (0 kalau belum pernah menyatakan).
  ///        Kalau angka ini masih di depan, artinya: tunggu sampai saat itu.
  /// @param berlakuSampai Akhir masa berlaku pernyataan terakhirnya (0 kalau belum pernah).
  error SiagaBelumPahamRisiko(address pengguna, uint64 aktifMulai, uint64 berlakuSampai);
  /// @notice Pernyataan hanya bisa dibuat saat sirene (sakelar Siaga) menyala.
  error SiagaTidakMenyala();
  error IndeksTidakSah();

  constructor(address indeks) {
    if (indeks == address(0) || indeks.code.length == 0) revert IndeksTidakSah();
    INDEKS = IIndeksCuacaMin(indeks);
    // Harus bisa dibaca; kalau tidak, pemasangan gagal dengan pesan yang jelas.
    try IIndeksCuacaMin(indeks).siagaAktif() returns (bool) {}
    catch {
      revert IndeksTidakSah();
    }
  }

  /// @notice Menyatakan "saya paham risikonya" untuk alamat pemanggil sendiri.
  /// @dev - HARUS dipanggil langsung oleh wallet pengguna, bukan lewat perantara bersama
  ///        (lihat catatan di atas kontrak).
  ///      - Hanya bisa saat sakelar Siaga menyala, supaya pernyataan dibuat ketika risikonya
  ///        memang sedang ada (bukan "titip tanda tangan" jauh-jauh hari).
  ///      - Pernyataan BARU baru aktif 60 detik kemudian. Jadi tidak bisa digabung dengan `cek()`
  ///        dalam satu paket, satu bundel, atau dua transaksi beruntun.
  ///      - Berlaku 24 jam sejak dinyatakan, lalu kedaluwarsa.
  ///      - Memperbarui pernyataan yang MASIH berlaku memperpanjang masa berlakunya (24 jam dari
  ///        sekarang) TANPA mengubah waktu aktif yang lama. Jadi memperbarui tidak pernah membuat
  ///        pengguna terkunci sendiri, dan tidak pula mempercepat pernyataan yang belum aktif.
  function nyatakanPahamRisiko() external {
    if (!INDEKS.siagaAktif()) revert SiagaTidakMenyala();
    uint64 sekarang = uint64(block.timestamp);
    Pernyataan memory lama = _pernyataan[msg.sender];
    uint64 aktifMulai;
    if (lama.waktu != 0 && sekarang <= uint256(lama.waktu) + MASA_BERLAKU) {
      aktifMulai = lama.aktifMulai; // pernyataan lama belum kedaluwarsa: waktu aktifnya dipertahankan
    } else {
      aktifMulai = sekarang + uint64(JEDA_AKTIF); // pernyataan baru: tunggu 60 detik
    }
    _pernyataan[msg.sender] = Pernyataan({waktu: sekarang, aktifMulai: aktifMulai});
    emit PahamRisikoDinyatakan(msg.sender, sekarang, aktifMulai, sekarang + uint64(MASA_BERLAKU));
  }

  /// @notice Dipanggil wallet pengguna sebagai langkah pertama paket setoran.
  ///         Lolos kalau sakelar Siaga padam (apa pun statusnya: Cerah, Waspada, atau
  ///         Tidak diketahui). Kalau sakelar menyala, hanya lolos bila pemanggil punya
  ///         pernyataan paham risiko yang sudah aktif dan masih berlaku. Selain itu: gagal (revert).
  /// @dev HARUS dipanggil LANGSUNG dari wallet pengguna di dalam paket atomiknya (mis.
  ///      `executeBatch` smart wallet). Yang diperiksa adalah `msg.sender`. Kalau dipanggil lewat
  ///      perantara bersama (Multicall, router), yang diperiksa adalah perantara itu, bukan
  ///      penggunanya — pengecekan kehilangan arti.
  function cek() external view {
    if (!INDEKS.siagaAktif()) return;
    if (!_berlaku(msg.sender)) {
      Pernyataan memory p = _pernyataan[msg.sender];
      revert SiagaBelumPahamRisiko(msg.sender, p.aktifMulai, berlakuSampai(msg.sender));
    }
  }

  /// @notice Untuk tampilan web: apakah `pengguna` akan lolos `cek()` saat ini?
  /// @return boleh True kalau `cek()` akan lolos.
  /// @return siaga Keadaan sakelar Siaga saat ini.
  /// @return pernyataanBerlaku Apakah pernyataan paham risikonya sudah aktif dan masih berlaku.
  function bolehSetor(address pengguna) external view returns (bool boleh, bool siaga, bool pernyataanBerlaku) {
    siaga = INDEKS.siagaAktif();
    pernyataanBerlaku = _berlaku(pengguna);
    boleh = !siaga || pernyataanBerlaku;
  }

  /// @notice Akhir masa berlaku pernyataan terakhir `pengguna` (0 kalau belum pernah menyatakan).
  function berlakuSampai(address pengguna) public view returns (uint64) {
    uint64 waktu = _pernyataan[pengguna].waktu;
    return waktu == 0 ? 0 : waktu + uint64(MASA_BERLAKU);
  }

  /// @notice Data mentah pernyataan terakhir `pengguna`.
  function pernyataan(address pengguna) external view returns (uint64 waktu, uint64 aktifMulai) {
    Pernyataan memory p = _pernyataan[pengguna];
    return (p.waktu, p.aktifMulai);
  }

  function _berlaku(address pengguna) internal view returns (bool) {
    Pernyataan memory p = _pernyataan[pengguna];
    if (p.waktu == 0) return false;
    if (block.timestamp < p.aktifMulai) return false; // pernyataan baru: belum lewat 60 detik
    return block.timestamp <= uint256(p.waktu) + MASA_BERLAKU;
  }
}
