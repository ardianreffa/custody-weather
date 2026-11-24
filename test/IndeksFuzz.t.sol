// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {IndeksCuaca} from "src/IndeksCuaca.sol";
import {FeedTiruan} from "./mocks/Tiruan.sol";
import {IndeksUjiDasar} from "./IndeksCuaca.t.sol";

/// Uji acak (fuzz) untuk mesin sakelar Siaga.
/// Urutan 30 update dibuat acak: jenis keadaan dan jarak waktunya. Sebuah "model" sederhana di
/// dalam uji menghitung apa yang SEHARUSNYA terjadi menurut aturan tertulis, lalu dibandingkan
/// dengan kontrak setelah setiap update.
contract IndeksFuzzTest is IndeksUjiDasar {
  enum Jenis {
    Bahaya, // 5–10 saham murah
    Normal, // 0–4 saham murah, tanpa pool lemah
    AbuAbu, // 0–4 saham murah + 5 pool lemah (hasil bergantung pada pool lemah)
    DataKurang, // hanya 5 saham segar (kelimanya murah)
    PasarTutup // semua feed diam lebih dari 4 jam (6 pool murah)
  }

  function setUp() public {
    _pasang();
  }

  function _siapkan(Jenis j, uint256 acak) internal {
    _semuaNormal();
    if (j == Jenis.Bahaya) {
      _poolMurah(5 + (acak % 6));
    } else if (j == Jenis.Normal) {
      _poolMurah(acak % 5);
    } else if (j == Jenis.AbuAbu) {
      uint256 m = acak % 5;
      _poolMurah(m);
      for (uint256 i = m; i < m + 5; i++) _poolLemah(i);
    } else if (j == Jenis.DataKurang) {
      _poolMurah(5);
      for (uint256 i = 5; i < N; i++) feed[i].aturMode(FeedTiruan.Mode.Menolak);
    } else {
      _poolMurah(6);
      for (uint256 i; i < N; i++) feed[i].atur(feed[i].jawaban(), block.timestamp - 4 hours - 1);
    }
  }

  // Model aturan tertulis (disimpan di sini supaya tiap langkah bisa dijalankan sebagai panggilan
  // terpisah; itu hanya supaya uji berjalan cepat).
  uint32 mTinggi;
  uint32 mRendah;
  bool mSiaga;
  uint256 mNilai;

  function testFuzz_MesinSiaga_SesuaiAturan(uint256 benih) public {
    for (uint256 langkah; langkah < 30; langkah++) {
      benih = uint256(keccak256(abi.encode(benih, langkah)));
      this.langkahMesin(benih, langkah);
    }
  }

  function langkahMesin(uint256 benih, uint256 langkah) external {
    uint24[7] memory jarak =
      [uint24(30 minutes), 30 minutes, 30 minutes, 1 hours, 2 hours, 2 hours + 1, 3 hours];
    Jenis j = Jenis(benih % 5);
    if (langkah > 0) _maju(jarak[(benih >> 8) % 7]);
    if (indeks.bursaTutup(block.timestamp)) vm.warp(indeks.bukaLagi(block.timestamp)); // lewati akhir pekan
    _siapkan(j, benih >> 16);

    bool siagaSebelum = indeks.siagaAktif();
    indeks.update();

    // ---- model aturan tertulis ----
    if (mNilai != 0 && block.timestamp - mNilai > 2 hours) {
      mTinggi = 0;
      mRendah = 0;
    }
    if (j == Jenis.Bahaya) {
      mTinggi++;
      mRendah = 0;
      if (mTinggi >= 4) mSiaga = true;
      mNilai = block.timestamp;
    } else if (j == Jenis.Normal) {
      mRendah++;
      mTinggi = 0;
      if (mRendah >= 4) mSiaga = false;
      mNilai = block.timestamp;
    } else {
      mRendah = 0; // tidak bisa dinilai: hitungan Siaga dibekukan, hitungan padam diulang
    }

    assertEq(indeks.updateSkorTinggiBeruntun(), mTinggi, "hitungan menuju Siaga");
    assertEq(indeks.updateSkorRendahBeruntun(), mRendah, "hitungan menuju padam");
    assertEq(indeks.siagaAktif(), mSiaga, "sakelar Siaga");
    assertEq(indeks.waktuNilaiTerakhir(), mNilai, "waktu penilaian terakhir");

    // ---- sifat yang harus selalu benar ----
    bool siagaSesudah = indeks.siagaAktif();
    if (!siagaSebelum && siagaSesudah) {
      assertTrue(j == Jenis.Bahaya, "sirene hanya boleh menyala pada update Bahaya");
      assertGe(indeks.jumlahBermasalah(), 5);
      assertGe(indeks.skor(), 50);
    }
    if (siagaSebelum && !siagaSesudah) assertTrue(j == Jenis.Normal, "sirene hanya boleh padam pada update Normal");
    assertFalse(mTinggi > 0 && mRendah > 0, "dua hitungan tidak pernah berjalan bersamaan");

    uint8 st = _status();
    if (j == Jenis.DataKurang || j == Jenis.PasarTutup) assertEq(st, TIDAK_DIKETAHUI);
    else if (siagaSesudah) assertEq(st, SIAGA);
    else assertTrue(st == CERAH || st == WASPADA);
    assertEq(indeks.pasarBuka(), j != Jenis.PasarTutup);
  }

  /// Sirene tidak pernah menyala kalau jumlah saham bermasalah selalu di bawah 5, apa pun
  /// susunan feed basi, pool lemah, dan jarak update-nya.
  function testFuzz_KurangDari5SahamBermasalah_TidakPernahSiaga(uint256 benih) public {
    for (uint256 langkah; langkah < 24; langkah++) {
      benih = uint256(keccak256(abi.encode(benih, langkah)));
      this.langkahKurangDari5(benih, langkah);
    }
  }

  function langkahKurangDari5(uint256 benih, uint256 langkah) external {
    if (langkah > 0) _maju(30 minutes + ((benih >> 8) % 3) * 30 minutes);
    if (indeks.bursaTutup(block.timestamp)) vm.warp(indeks.bukaLagi(block.timestamp));
    _semuaNormal();
    _poolMurah((benih >> 16) % 5); // 0..4 saham murah (saham 0..3)
    // saham 4..9: acak antara normal, feed mati (keluar dari penyebut), atau pool lemah
    for (uint256 i = 4; i < N; i++) {
      uint256 pilih = (benih >> (24 + 2 * i)) % 3;
      if (pilih == 1) feed[i].aturMode(FeedTiruan.Mode.Menolak);
      else if (pilih == 2) _poolLemah(i);
    }
    indeks.update();
    assertLt(indeks.jumlahBermasalah(), 5);
    assertEq(indeks.updateSkorTinggiBeruntun(), 0);
    assertFalse(indeks.siagaAktif());
  }

  /// Skor selalu = bermasalah x 100 / segar (dibulatkan ke bawah), dan saham dengan pool lemah
  /// tidak pernah keluar dari penyebut.
  function testFuzz_SkorDanPenyebut(uint8 murah, uint8 lemah, uint8 feedMati) public {
    murah = uint8(bound(murah, 0, 10));
    lemah = uint8(bound(lemah, 0, 10 - murah));
    feedMati = uint8(bound(feedMati, 0, 10 - murah - lemah));
    _poolMurah(murah);
    for (uint256 i = murah; i < uint256(murah) + lemah; i++) _poolLemah(i);
    for (uint256 i = uint256(murah) + lemah; i < uint256(murah) + lemah + feedMati; i++) {
      feed[i].aturMode(FeedTiruan.Mode.Menolak);
    }
    indeks.update();
    uint256 segar = 10 - feedMati;
    assertEq(indeks.jumlahSegar(), segar);
    assertEq(indeks.jumlahBermasalah(), murah);
    assertEq(indeks.jumlahPoolLemah(), lemah);
    assertEq(indeks.skor(), segar == 0 ? 0 : (uint256(murah) * 100) / segar);
  }
}
