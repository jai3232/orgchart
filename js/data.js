/*
 * Seed data transcribed from "Carta Organisasi ADTEC KT DISEMBER 2026.pdf"
 * (CARTA ORGANISASI ADTEC JTM KAMPUS KUALA TERENGGANU — BULAN NOVEMBER 2026).
 *
 * Member line format:  "GRADE|Name|Role|Notes|Position override"
 *   - Name "Kosong"            -> vacant post (status: Kosong)
 *   - Name ending "(CBSM)"     -> status: CBSM (Cuti Belajar Sepenuh Masa)
 *   - Grade note "INTERIM"     -> status: Interim
 *   - Notes "Penempatan sementara..." -> status: Penempatan Sementara
 */
(function () {
  'use strict';

  const U = (id, parentId, name, type, opts = {}) => ({
    id, parentId, name, type,
    layout: opts.layout || 'row',
    color: opts.color || '',
    order: 0,
  });

  const units = [
    U('pengarah', null, 'Pengarah', 'pejabat', { color: '#f6c9a9' }),
    U('setiausaha', 'pengarah', 'Pem. Setiausaha Pejabat', 'pejabat', { color: '#f5df6b' }),
    U('tpl', 'pengarah', 'Timbalan Pengarah (Latihan)', 'pejabat', { color: '#f6c9a9' }),
    U('tpo', 'pengarah', 'Timbalan Pengarah (Operasi)', 'pejabat', { color: '#f6c9a9' }),

    U('j-mek', 'tpl', 'Mekanikal & Pengeluaran', 'jabatan', { layout: 'column', color: '#9fc5e8' }),
    U('b-paip-mg', 'j-mek', 'Pemasangan Paip Minyak & Gas', 'bahagian'),
    U('b-peny-mek', 'j-mek', 'Penyenggaraan Mekanikal', 'bahagian'),
    U('b-pemesinan', 'j-mek', 'Pembuatan (Pemesinan)', 'bahagian'),

    U('j-ee', 'tpl', 'Elektrikal & Elektronik', 'jabatan', { layout: 'column', color: '#aab6cc' }),
    U('b-pjer', 'j-ee', 'Penjaga Jentera Elektrik Voltan Rendah', 'bahagian'),
    U('b-elektrik', 'j-ee', 'Elektrik', 'bahagian'),
    U('b-penyejuk', 'j-ee', 'Penyejukbekuan & Penyamanan Udara', 'bahagian'),
    U('b-komputer', 'j-ee', 'Komputer Sistem', 'bahagian'),

    U('j-sivil', 'tpl', 'Sivil & Struktur', 'jabatan', { layout: 'column', color: '#cfcfcf' }),
    U('b-paip-san', 'j-sivil', 'Binaan (Paip & Sanitari)', 'bahagian'),
    U('b-kayu', 'j-sivil', 'Binaan (Berasaskan Kayu)', 'bahagian'),
    U('b-sivil', 'j-sivil', 'Binaan (Sivil & Struktur)', 'bahagian'),

    U('b-ppl', 'tpo', 'Pengurusan Pelajar & Latihan', 'bahagian', { color: '#b6d7a8' }),
    U('b-cess', 'tpo', 'Community & Employment Support Service', 'bahagian', { color: '#b6d7a8' }),
    U('b-aset', 'tpo', 'Pembangunan & Penyelenggaraan Aset', 'bahagian', { color: '#b6d7a8' }),
    U('b-kk', 'tpo', 'Kawalan Kualiti & Latihan', 'bahagian', { color: '#b6d7a8' }),
    U('b-psm', 'tpo', 'Pusat Sumber & Multimedia', 'bahagian', { color: '#b6d7a8' }),
    U('b-kp', 'tpo', 'Khidmat Pengurusan', 'bahagian', { layout: 'column', color: '#ffd966' }),
    U('u-pentadbiran', 'b-kp', 'Perkhidmatan & Pentadbiran', 'unit'),
    U('u-kewangan', 'b-kp', 'Kewangan', 'unit'),
    U('u-asrama', 'b-kp', 'Asrama', 'unit'),
  ];

  const KB = 'Ketua Bahagian';
  const KU = 'Ketua Unit';

  const members = {
    'pengarah': ['DV14(M)(KC)|Ts. Wan Ahmad Jailani bin Wan Ngah|Pengarah||Pengarah'],
    'setiausaha': ['N1|Kosong|||Pembantu Setiausaha Pejabat'],
    'tpl': ['DV12|Kosong|Timbalan Pengarah||Timbalan Pengarah (Latihan)'],
    'tpo': ['DV12(KC)|Mohamad Shukri bin Ghani|Timbalan Pengarah||Timbalan Pengarah (Operasi)'],

    'j-mek': ['DV10|Mohd Faizol bin Ahmad|Ketua Jabatan'],
    'b-paip-mg': [
      `DV6(TBK1)|Abdul Rahim bin Hussin|${KB}`,
      'DV10|Kosong',
      'DV6(KC)|Amir bin Abdullah Shah Aimin',
      'DV6(TBK1)|Mazli bin Mohamad',
      'DV5|Tc. Mohamad Sukery bin Md Lazim',
      'DV5(KUP)|Mohd Nadzori bin Mohamed',
    ],
    'b-peny-mek': [
      `DV8(KC)|Suhaimi bin Mohamed|${KB}`,
      'DV6(KC)|Norzuriawati binti Abdullah',
      'DV6(KC)|Ridzuan bin Ibrahim',
      'DV5|Che Wan Azami bin Che Wan Nordin',
      'DV5|Kosong',
      'DV2|Kosong',
      'DV6(M)(KUP)|Mohd Rizad bin Abdul Karim',
    ],
    'b-pemesinan': [
      `DV8(KC)|Nor Hisanizuari bin Abu Naim|${KB}`,
      'DV7(TBK2)|Ismail bin Sulong',
      'DV5|Kosong',
      'DV2(TBK1)|Safinazliza binti Omar',
      'DV5(KUP)|Azhar bin Ab Aziz',
      'DV5(KUP)|Tc. Ahmad Jamaludin bin Rosdi',
      'DV1|Kosong',
    ],

    'j-ee': ['DV12(KC)|Ts. Mad Zufri bin Ismail|Ketua Jabatan'],
    'b-pjer': [
      `DV9|Hjh. Ts. Cik Hazwaty binti Che Hussin|${KB}`,
      'DV8(KC)|Mohd Ariff bin Ab Ghani',
      'DV7|Tc. Adnan bin Shafie',
      'DV6(KC)|Mohd bin Jusoh',
      'DV6(KC)|Ezwanizan bin Ahmad',
      'DV6(KC)|Tc. Shrim @ Shaharin bin Mat Hussin',
      'DV6(KC)|Muhd Azri bin Razali (CBSM)',
    ],
    'b-elektrik': [
      `DV7(TBK2)|Mohd Zahariman bin Ghani|${KB}`,
      'DV7|Kosong',
      'DV6(KC)|Rahisham bin Osman',
      'DV6(KC)|Bulfallah Quhameini bin Che Mat',
      'DV6(KC)(M)|Mohd Faizol bin Mohd Noor',
      'DV5(KUP)|Nik Mohd Saufi bin Nik Ahmad Kamil',
      'DV2(TBK1)|Roslee bin Awang Hab',
    ],
    'b-penyejuk': [
      `DV8(KC)|W. Hamda bin W. Hussin|${KB}`,
      'DV6(TBK1)|Noorazira binti Ismail',
      'DV6(KC)|Mohd Sharizan bin Abu Bakar',
      'DV5|Kosong',
      'DV6(KC)|Ahmad Fadhlullah bin Rusaidi',
      'DV5|Amran Ismail',
      'DV6(M)(KUP)|Md. Rozihan bin Abd. Razak',
    ],
    'b-komputer': [
      `DV7(TBK2)|Mohd Heikal bin Rahim|${KB}`,
      'DV6(KC)|Tc. Suhaime bin Said',
      'DV6(KC)|Junaidah binti Matli',
      'DV5(INTERIM)|Muhammad Irshad bin Ismail',
      'DV5(KUP)|Norazida binti Husin',
      'DV1|Kosong',
    ],

    'j-sivil': ['DV10|Zulkifli bin Tahir|Ketua Jabatan'],
    'b-paip-san': [
      `DV7(KC)|Haliza binti Abd Rahman|${KB}`,
      'DV5|Kosong',
      'DV6(KC)|Mohd Faizal bin Che Mustafa',
      'DV6(KC)|Nor Azman bin Mohd @ Rusdi',
      'DV6|Mohd Ab. Duh bin Mohd Jaffar',
      'DV5(KUP)|Mohd Adi bin Mustapha',
    ],
    'b-kayu': [
      `DV8(KC)|Abd. Rahim bin Abdullah|${KB}`,
      'DV6(KC)|Tc. Halijah binti Hassan',
      'DV5(KUP)|Norsalinda binti Abdul Kamal',
      'DV5|Norazlan bin Muhamad',
      'DV2|Tc. Suhana binti Hj. Omar (CBSM)',
    ],
    'b-sivil': [
      `DV6(TBK1)|Hj. Mohd Shafizan bin Yusof|${KB}`,
      'DV10|Kosong',
      'DV6(KC)|Nur Shafawati binti Abd Razak',
      'DV6(KC)|Zainal Azdi bin Muhammad',
      'DV6(KC)|Noor Azelia Akma binti Abd Rahim',
      'DV5(KUP)|Kosong',
      'DV2|Tc. Zulkhairee bin Othman',
      'DV1|Kosong',
    ],

    'b-ppl': [
      `DV10|Baizura Aini binti Mohd Azizi|${KU}`,
      'DG9|Wan Arbaein binti Ali',
      'S10|Nurhasniza binti Jusoh',
      'S6(TBK1)|Ishak bin Buniyami',
      'DV5(KUP)|Kasmaeza binti Kamaruddin',
      'DV5|Tc. Ahmad Shafiq bin Ab Ghani',
    ],
    'b-cess': [
      `DV9|Zamri bin Nawi|${KU}`,
      'DG10(TBK)|Nabihah binti Azrin',
      'DG10(TBK)|Afifah binti Abd. Wahab',
      'DV6(M)(KC)(KUP)|Noor Irliana binti Ibrahim',
      'DV5(KUP)|Asri bin Nayan||Penempatan sementara di HQ',
    ],
    'b-aset': [
      `DV10|Aznizah binti Ahmad Daud|${KU}`,
      'DV9|Nurulhuda binti Kamarudin',
      'DV6(TBK1)|Mohd Afandy bin Abdul Rahman',
      'DV6(TBK1)|Norazilah binti Yunus',
      'DV2(M)|Abdul Halim bin Mohamad',
      'J1|Mohd Noor Suhaimee bin Deraman',
      'H2(TBK1)|Azmi bin Harun',
      'H2(TBK1)|Muhammad Hisham bin Abdullah',
    ],
    'b-kk': [
      `DV10|Ts. Nik Mohd Syahirruddin bin Jusoh|${KU}`,
      'DG12(KUP)|Aida Nujbah binti Mustapha',
      "DV7|Wan Na'mah binti Wan Hitam",
      'DV7(M)(KC)|Tc. Tuan Muhammad Zamanee Nor bin Tuan Nordin',
      'DV5|Kosong',
    ],
    'b-psm': [
      `DG10(KUP)|An-Nur Farahshikin binti A. Rahim|${KU}`,
      'DV9|Kosong',
      'DV7|Mohd Alias bin Ismail',
      'DV7(M)|Nor Dahiyah binti Ghazali',
      'FA5(KUP)|Noor Adzlenda binti Lamlee',
      'S2(TBK1)|Rohaimi bin Fatah',
      'DV5(KUP)|Kosong',
    ],
    'b-kp': ['N6|Norani binti Harun|Ketua Bahagian'],
    'u-pentadbiran': [
      'N5|Roziana binti Ab Ghani',
      'N2(TBK1)|Nur Hidayah binti Kamal',
      'N2(TBK1)|Nur Wazni binti Mohamed',
      'N1(TBK1)|Amirah Najwa binti R. Azmi',
      'N2(TBK1)|Mohamad Amilnuddin bin Ngah',
      'N2(TBK1)|Rohana binti Ahmad @ Awang Long',
      'H1|Mohd Zulkifli bin A. Rashid',
      'H1|Fauzi bin Awang Ngah',
      'H1|Harfiza Maria binti Ab Halim',
    ],
    'u-kewangan': [
      'N3(TBK2)|Norbi bin Ismail',
      'W2(TBK1)|Iza Haryani binti Othman',
      'W2(TBK1)|Zafirah Aimi binti Mohd Zaki',
    ],
    'u-asrama': [
      'N2(TBK1)|Norfaeidah binti Awang',
      'N2(TBK1)|Zulkifli bin Abdullah',
      'H1|Kosong',
      'H1|Mohd Kamaruzaman bin Ghazali',
      'H2(TBK1)|Mohamad Kodin bin Abd. Rahman',
    ],
  };

  // Position titles follow the vacancy table in the PDF (KEKOSONGAN JAWATAN).
  function positionFor(grade) {
    const m = /^([A-Z]+)(\d+)/.exec(grade);
    if (!m) return '';
    const [, series, n] = m;
    const num = Number(n);
    if (series === 'DV') {
      if (num >= 9) return 'Pegawai Latihan Vokasional';
      if (num >= 5) return 'Penolong Pegawai Latihan Vokasional';
      return 'Pembantu Pegawai Latihan Vokasional';
    }
    if (series === 'H') return 'Pembantu Khidmat Am';
    return '';
  }

  function parseGrade(raw) {
    const base = raw.replace(/\(.*$/, '').trim();
    const notes = [...raw.matchAll(/\(([^)]+)\)/g)].map((m) => m[1].trim());
    return { grade: base, gradeNotes: notes.join(', ') };
  }

  let seq = 0;
  const pid = () => 'p' + (++seq).toString(36) + Math.random().toString(36).slice(2, 6);

  function build() {
    seq = 0;
    const unitCopy = units.map((u, i) => ({ ...u, order: i }));
    const people = [];
    Object.entries(members).forEach(([unitId, lines]) => {
      lines.forEach((line, idx) => {
        const [gradeRaw, nameRaw = '', role = '', notes = '', posOverride = ''] = line.split('|');
        const { grade, gradeNotes } = parseGrade(gradeRaw);
        let name = nameRaw.trim();
        let status = 'Aktif';
        if (/^kosong$/i.test(name)) { status = 'Kosong'; name = ''; }
        if (/\(CBSM\)\s*$/i.test(name)) { status = 'CBSM'; name = name.replace(/\s*\(CBSM\)\s*$/i, ''); }
        if (/INTERIM/i.test(gradeNotes)) status = 'Interim';
        if (/penempatan sementara/i.test(notes)) status = 'Penempatan Sementara';
        people.push({
          id: pid(),
          unitId,
          order: idx,
          name,
          position: posOverride || (role === 'Ketua Jabatan' ? 'Ketua Jabatan' : positionFor(grade)) || 'Kakitangan',
          grade,
          gradeNotes,
          status,
          role,
          department: '',
          division: '',
          unit: '',
          staffId: '',
          email: '',
          phone: '',
          joinDate: '',
          notes,
        });
      });
    });
    return {
      version: 1,
      meta: {
        title: 'Carta Organisasi ADTEC JTM Kampus Kuala Terengganu',
        period: '2026-11', // month & year of the chart (YYYY-MM)
        updated: new Date().toISOString(),
      },
      units: unitCopy,
      people,
    };
  }

  window.ORG_SEED = { build };
})();
