/**
 * Data Lengkap Psikotes PAPI Kostick (Perception and Preference Inventory)
 * - 20 Dimensi (10 Roles & 10 Needs) dalam 7 Aspek Kerja
 * - 90 Pasang Pernyataan Forced-Choice (180 pernyataan unik Bahasa Indonesia)
 * - Setiap dimensi muncul tepat 9 kali (Skor 0 s/d 9) dengan keseimbangan posisi A/B
 */
(function () {
  const PAPI_AREAS = [
    { id: "work_direction", name: "Arah Kerja (Work Direction)", color: "#2563eb", dims: ["N", "G", "A"] },
    { id: "leadership", name: "Kepemimpinan (Leadership)", color: "#dc2626", dims: ["L", "P", "I"] },
    { id: "activity", name: "Aktivitas Kerja (Activity)", color: "#d97706", dims: ["T", "V"] },
    { id: "social", name: "Relasi Sosial (Social Nature)", color: "#059669", dims: ["X", "S", "B", "O"] },
    { id: "work_style", name: "Gaya Kerja (Work Style)", color: "#7c3aed", dims: ["R", "D", "C"] },
    { id: "temperament", name: "Temperamen (Temperament)", color: "#db2777", dims: ["Z", "E", "K"] },
    { id: "followership", name: "Ketaatan & Dukungan (Followership)", color: "#0891b2", dims: ["F", "W"] }
  ];

  // Urutan resmi pada Lingkaran Psikogram PAPI Kostick (searah jarum jam)
  const WHEEL_ORDER = ["G", "L", "I", "T", "V", "S", "R", "D", "C", "E", "N", "A", "P", "X", "B", "O", "Z", "K", "F", "W"];

  const PAPI_DIMENSIONS = {
    G: {
      code: "G",
      type: "Role",
      area: "work_direction",
      name: "Hard Intense Worked",
      label: "Peran Pekerja Keras",
      desc: "Mengukur ketekunan dan kesediaan bekerja keras secara intens untuk menyelesaikan beban kerja.",
      high: "Pekerja keras yang tekun, berdedikasi tinggi, dan sanggup mencurahkan energi ekstra untuk menuntaskan tugas.",
      mid: "Bekerja cukup tekun secara wajar sesuai tuntutan tanggung jawab tanpa memaksakan diri berlebihan.",
      low: "Cenderung bekerja santai, mencari cara paling ringan/efisien, dan kurang menyukai beban kerja berat berkepanjangan."
    },
    N: {
      code: "N",
      type: "Need",
      area: "work_direction",
      name: "Need to Finish Task",
      label: "Kebutuhan Menuntaskan Tugas",
      desc: "Mengukur dorongan pribadi untuk menyelesaikan satu pekerjaan hingga tuntas sebelum berpindah.",
      high: "Memiliki komitmen kuat menyelesaikan satu tugas sampai tuntas sebelum beralih ke pekerjaan lain.",
      mid: "Mampu menjaga penyelesaian tugas penting namun tetap fleksibel menangani beberapa pekerjaan paralel.",
      low: "Lebih nyaman menangani banyak tugas sekaligus atau mendelegasikan penyelesaian akhir kepada orang lain."
    },
    A: {
      code: "A",
      type: "Need",
      area: "work_direction",
      name: "Need to Achieve",
      label: "Kebutuhan Berprestasi",
      desc: "Mengukur tingkat ambisi, dorongan mencapai target tinggi, dan keinginan untuk unggul.",
      high: "Ambisius, berorientasi target tinggi, dan selalu terdorong melampaui standar pencapaian.",
      mid: "Memiliki target pencapaian yang realistis dan seimbang antara ambisi karier dan stabilitas kerja.",
      low: "Tidak terlalu terdorong oleh kompetisi atau target agresif; lebih mengutamakan kenyamanan dan kestabilan."
    },
    L: {
      code: "L",
      type: "Role",
      area: "leadership",
      name: "Leadership Role",
      label: "Peran Kepemimpinan",
      desc: "Mengukur kepercayaan diri dalam memosisikan diri sebagai pemimpin dan pengarah kelompok.",
      high: "Percaya diri memimpin, nyaman mengambil peran sebagai pengarah tim, dan mampu memproyeksikan otoritas.",
      mid: "Bersedia memimpin apabila diminta situasi, namun juga nyaman bekerja sebagai anggota tim.",
      low: "Lebih suka bekerja sebagai kontributor individu atau mengikuti arahan pemimpin daripada memimpin langsung."
    },
    P: {
      code: "P",
      type: "Need",
      area: "leadership",
      name: "Need to Control Others",
      label: "Kebutuhan Mengendalikan Orang Lain",
      desc: "Mengukur keinginan untuk memengaruhi, mengarahkan, dan memegang kendali atas kinerja orang lain.",
      high: "Senang mengatur, mengarahkan pekerjaan orang lain, dan merasa bertanggung jawab atas kendali tim.",
      mid: "Mengambil kendali seperlunya dalam koordinasi tanpa bersikap terlalu menguasai.",
      low: "Enggan mengatur atau mendikte rekan kerja; lebih menghargai kemandirian masing-masing individu."
    },
    I: {
      code: "I",
      type: "Role",
      area: "leadership",
      name: "Ease in Decision Making",
      label: "Kemudahan Mengambil Keputusan",
      desc: "Mengukur kecepatan, keberanian, dan kelancaran dalam mengambil keputusan berisiko.",
      high: "Cepat, tegas, dan tidak ragu mengambil keputusan bahkan ketika informasi belum sepenuhnya lengkap.",
      mid: "Mengambil keputusan secara seimbang setelah menimbang risiko dan data utama yang tersedia.",
      low: "Sangat berhati-hati, membutuhkan pertimbangan matang, analisis detail, atau masukan pihak lain sebelum memutuskan."
    },
    T: {
      code: "T",
      type: "Role",
      area: "activity",
      name: "Pace",
      label: "Tempo / Kecepatan Kerja",
      desc: "Mengukur ritme kerja mental dan urgensi dalam mengeksekusi aktivitas sehari-hari.",
      high: "Bekerja dengan tempo cepat, sigap, aktif, dan merasa tidak nyaman jika situasi berjalan lamban.",
      mid: "Menjaga ritme kerja yang stabil dan menyesuaikan kecepatan sesuai tenggat waktu.",
      low: "Lebih menyukai ritme kerja yang tenang, tidak terburu-buru, dan penuh kehati-hatian."
    },
    V: {
      code: "V",
      type: "Role",
      area: "activity",
      name: "Vigorous Type",
      label: "Energi & Vitalitas Kerja",
      desc: "Mengukur tingkat energi fisik, mobilitas, dan ketahanan beraktivitas aktif.",
      high: "Berenergi tinggi, tangkas secara fisik, menyukai aktivitas lapangan atau mobilitas dinamis.",
      mid: "Memiliki stamina kerja yang cukup seimbang antara aktivitas di meja dan kegiatan lapangan.",
      low: "Lebih nyaman bekerja dalam posisi menetap/di balik meja dengan aktivitas fisik yang minimal."
    },
    X: {
      code: "X",
      type: "Need",
      area: "social",
      name: "Need to be Noticed",
      label: "Kebutuhan Diperhatikan",
      desc: "Mengukur keinginan untuk tampil menonjol, diakui, dan menjadi pusat perhatian.",
      high: "Senang tampil menonjol, mengharapkan pengakuan terbuka atas kontribusi, dan nyaman menjadi sorotan.",
      mid: "Menghargai apresiasi yang wajar tanpa harus selalu tampil di depan publik.",
      low: "Rendah hati, cenderung bekerja di balik layar, dan tidak suka mencari sorotan perhatian."
    },
    S: {
      code: "S",
      type: "Role",
      area: "social",
      name: "Social Extension",
      label: "Ekstensi Hubungan Sosial",
      desc: "Mengukur keterbukaan, kehangatan, dan kemampuan membangun relasi sosial secara luas.",
      high: "Sangat ramah, mudah bergaul, aktif berinteraksi, dan cepat membangun jejaring dengan banyak orang.",
      mid: "Mampu bersosialisasi dengan baik di lingkungan kerja namun tetap menjaga ruang privasi.",
      low: "Cenderung pendiam, selektif dalam bergaul, dan lebih fokus pada tugas daripada interaksi sosial luas."
    },
    B: {
      code: "B",
      type: "Need",
      area: "social",
      name: "Need to Belong to Groups",
      label: "Kebutuhan Diterima Kelompok",
      desc: "Mengukur dorongan untuk menjadi bagian dari tim yang solid dan diterima oleh kelompok.",
      high: "Sangat menghargai kebersamaan tim, loyal terhadap kelompok, dan nyaman bekerja dalam kolaborasi erat.",
      mid: "Dapat bekerja baik secara tim maupun mandiri sesuai kebutuhan pekerjaan.",
      low: "Sangat mandiri dan tidak terlalu bergantung pada persetujuan atau kehangatan kelompok."
    },
    O: {
      code: "O",
      type: "Need",
      area: "social",
      name: "Need for Closeness & Affection",
      label: "Kebutuhan Kedekatan Personal",
      desc: "Mengukur kebutuhan akan hubungan interpersonal yang hangat, akrab, dan saling peduli.",
      high: "Mengutamakan kedekatan personal, kepekaan emosional, dan hubungan yang hangat dengan rekan kerja.",
      mid: "Menjaga hubungan kerja yang sopan dan bersahabat tanpa terlalu melibatkan aspek emosional.",
      low: "Bersikap objektif, profesional, dan menjaga jarak emosional agar tetap netral dalam bekerja."
    },
    R: {
      code: "R",
      type: "Role",
      area: "work_style",
      name: "Theoretical Type",
      label: "Pola Pikir Konseptual / Teoritis",
      desc: "Mengukur ketertarikan pada konsep abstrak, perencanaan strategis, dan analisis teoritis.",
      high: "Menyukai perencanaan jangka panjang, pemikiran konseptual, ide strategis, dan analisis mendalam.",
      mid: "Mampu memadukan konsep perencanaan dengan pelaksanaan praktis di lapangan.",
      low: "Sangat praktis dan realistis; lebih fokus pada eksekusi nyata daripada teori atau konsep abstrak."
    },
    D: {
      code: "D",
      type: "Role",
      area: "work_style",
      name: "Interest in Working with Details",
      label: "Ketelitian pada Detail",
      desc: "Mengukur ketertarikan dan kesabaran menangani rincian data, angka, dan ketepatan teknis.",
      high: "Sangat teliti, cermat memeriksa detail kecil, dan menikmati pekerjaan berbasis data atau akurasi tinggi.",
      mid: "Cukup memperhatikan detail penting sambil tetap melihat gambaran besar pekerjaan.",
      low: "Lebih berfokus pada gambaran besar dan berpotensi merasa jenuh bila terlalu lama mengurus detail teknis."
    },
    C: {
      code: "C",
      type: "Role",
      area: "work_style",
      name: "Organized Type",
      label: "Keteraturan & Sistematika",
      desc: "Mengukur kecenderungan menyusun pekerjaan secara rapi, terstruktur, dan sistematis.",
      high: "Sangat terorganisir, rapi dalam administrasi/sistem kerja, dan menyukai alur kerja yang tertata jelas.",
      mid: "Menjaga keteraturan kerja secara memadai namun tetap luwes menghadapi situasi mendadak.",
      low: "Fleksibel, spontan, dan tidak terlalu terikat pada pengarsipan atau sistem kerja yang kaku."
    },
    Z: {
      code: "Z",
      type: "Need",
      area: "temperament",
      name: "Need for Change",
      label: "Kebutuhan akan Perubahan",
      desc: "Mengukur keinginan akan variasi tugas, pembaruan, dan ketidaksukaan terhadap rutinitas statis.",
      high: "Menyukai variasi tugas, tantangan baru, inovasi, dan cepat bosan dengan rutinitas yang monoton.",
      mid: "Terbuka pada perubahan terencana sambil tetap menghargai stabilitas operasional.",
      low: "Menyukai konsistensi, kestabilan metode kerja, dan nyaman mengerjakan rutinitas yang sudah mapan."
    },
    E: {
      code: "E",
      type: "Role",
      area: "temperament",
      name: "Emotional Restraint",
      label: "Pengendalian Emosi",
      desc: "Mengukur kemampuan menahan reaksi emosional dan tetap tenang dalam situasi tertekan.",
      high: "Sangat tenang, terkendali, jarang menunjukkan gejolak emosi, dan objektif menghadapi tekanan.",
      mid: "Mampu mengendalikan emosi secara wajar namun tetap ekspresif pada momen tertentu.",
      low: "Ekspresif secara emosional, spontan mengungkapkan perasaan senang maupun frustrasi secara terbuka."
    },
    K: {
      code: "K",
      type: "Need",
      area: "temperament",
      name: "Need to be Forceful",
      label: "Ketegasan & Daya Juang",
      desc: "Mengukur dorongan mempertahankan pendirian, ketegasan asertif, dan keberanian menghadapi konfrontasi.",
      high: "Tegas, asertif, berani mempertahankan argumen, dan tidak mudah mundur saat menghadapi pertentangan.",
      mid: "Bersikap asertif secara proporsional; tegas saat diperlukan namun tetap menjaga diplomasi.",
      low: "Menghindari konflik terbuka, lebih memilih mengalah atau mencari kompromi demi kedamaian."
    },
    F: {
      code: "F",
      type: "Need",
      area: "followership",
      name: "Need to Support Authority",
      label: "Dukungan terhadap Otoritas",
      desc: "Mengukur loyalitas, kepatuhan, dan kesediaan mendukung arahan atasan atau pimpinan.",
      high: "Loyal kepada atasan, kooperatif menjalankan arahan pimpinan, dan menghargai hierarki organisasi.",
      mid: "Menghormati arahan atasan secara profesional sambil tetap bersedia memberi masukan konstruktif.",
      low: "Sangat independen dan lebih suka bekerja berdasarkan pertimbangan sendiri daripada mengikuti arahan ketat."
    },
    W: {
      code: "W",
      type: "Need",
      area: "followership",
      name: "Need for Rules & Supervision",
      label: "Kebutuhan Aturan & Panduan",
      desc: "Mengukur kebutuhan akan kejelasan SOP, kebijakan tertulis, dan arahan pengawasan kerja.",
      high: "Merasa nyaman bekerja dengan SOP yang jelas, aturan tertulis, dan ekspektasi pengawasan yang terstruktur.",
      mid: "Mengikuti aturan pokok perusahaan namun tetap mampu berimprovisasi pada area abu-abu.",
      low: "Menyukai kebebasan penuh tanpa banyak batasan aturan atau pengawasan ketat."
    }
  };

  // 9 pernyataan unik untuk masing-masing 10 Role (45 pasang unik)
  const ROLE_STATEMENTS = {
    G: [
      "Saya bersedia bekerja lembur atau mencurahkan tenaga ekstra agar tugas selesai tepat waktu",
      "Saya dikenal sebagai pekerja keras yang tekun menghadapi beban kerja berat",
      "Saya tidak keberatan menangani tugas yang menuntut konsentrasi dan kerja keras tinggi",
      "Saya merasa puas bila hari kerja diisi dengan aktivitas produktif yang penuh dedikasi",
      "Saya tetap bekerja gigih meskipun pekerjaan terasa berat dan melelahkan",
      "Saya terbiasa mendorong diri sendiri untuk bekerja lebih keras daripada standar minimum",
      "Saya sanggup menanggung tanggung jawab kerja yang menuntut ketekunan penuh",
      "Saya lebih menghargai hasil yang dicapai melalui kerja keras yang konsisten",
      "Saya berusaha tampil sebagai karyawan yang paling tekun dan berdedikasi di tim"
    ],
    L: [
      "Saya merasa percaya diri ketika dipercaya memimpin jalannya sebuah tim kerja",
      "Saya terbiasa mengambil peran pemimpin saat kelompok membutuhkan pengarah",
      "Saya senang menjadi orang yang menentukan arah dan membagi peran dalam tim",
      "Saya merasa nyaman berdiri di depan untuk mewakili dan memimpin rekan kerja",
      "Dalam rapat tim, saya sering tampil mengarahkan diskusi menuju keputusan",
      "Saya yakin memiliki kapasitas untuk memotivasi dan memimpin orang lain",
      "Saya tidak ragu mengambil alih kepemimpinan ketika situasi proyek tidak menentu",
      "Saya lebih memilih posisi yang memberi wewenang sebagai pemimpin tim",
      "Orang lain sering memandang saya sebagai sosok yang layak memimpin"
    ],
    I: [
      "Saya dapat mengambil keputusan penting dengan cepat tanpa ragu berkepanjangan",
      "Saya tetap mantap memutuskan langkah meski situasi sedang penuh ketidakpastian",
      "Saya tidak suka menunda-nunda keputusan yang sudah harus segera diambil",
      "Saya berani menanggung risiko atas keputusan cepat yang saya buat",
      "Saya mudah menentukan pilihan terbaik di antara beberapa alternatif yang sulit",
      "Ketika masalah mendadak muncul, saya sigap memutuskan tindakan penanganannya",
      "Saya lebih percaya pada ketegasan keputusan daripada menunggu terlalu lama",
      "Saya jarang merasa bimbang setelah memilih suatu keputusan kerja",
      "Saya nyaman menjadi pengambil keputusan utama dalam situasi mendesak"
    ],
    T: [
      "Saya terbiasa bekerja dengan tempo cepat dan gesit menyelesaikan pekerjaan",
      "Saya merasa kurang nyaman jika alur kerja berjalan terlalu lamban",
      "Saya selalu berusaha bergerak cepat agar target harian segera tercapai",
      "Saya memiliki ritme kerja yang sigap dan penuh urgensi",
      "Saya lebih menyukai lingkungan kerja yang menuntut kecepatan respons tinggi",
      "Saya cenderung menyelesaikan pekerjaan lebih cepat daripada jadwal yang ditentukan",
      "Saya senang menjaga momentum kerja tetap cepat dan dinamis sepanjang hari",
      "Saya sigap berpindah ke langkah berikutnya begitu satu tahap selesai",
      "Kecepatan eksekusi merupakan salah satu keunggulan utama saya dalam bekerja"
    ],
    V: [
      "Saya memiliki energi fisik yang tinggi dan senang tugas yang aktif bergerak",
      "Saya lebih bersemangat jika pekerjaan melibatkan mobilitas atau kunjungan lapangan",
      "Saya jarang merasa lelah meski harus berpindah-pindah lokasi kerja",
      "Saya menikmati aktivitas kerja yang menuntut ketangkasan fisik dan stamina",
      "Saya lebih suka aktivitas kerja yang dinamis daripada duduk diam sepanjang hari",
      "Saya selalu terlihat aktif, bertenaga, dan penuh vitalitas saat bertugas",
      "Saya sanggup menjaga stamina tinggi dalam agenda kerja yang padat",
      "Saya menyukai kegiatan operasional lapangan yang menuntut gerak aktif",
      "Duduk terus-menerus di balik meja membuat energi saya cepat terasa jenuh"
    ],
    S: [
      "Saya mudah bergaul dan cepat akrab dengan orang-orang yang baru saya temui",
      "Saya senang memperluas jaringan pertemanan di dalam maupun di luar kantor",
      "Saya merasa berenergi ketika banyak berinteraksi dan berbincang dengan orang lain",
      "Saya selalu berusaha bersikap ramah dan terbuka kepada siapa saja di tempat kerja",
      "Saya mudah mencairkan suasana dalam pertemuan atau acara kelompok",
      "Saya senang bekerja di posisi yang menuntut komunikasi intens dengan banyak pihak",
      "Membangun relasi sosial yang luas merupakan hal yang alami bagi saya",
      "Saya merasa nyaman memulai percakapan dengan rekan kerja lintas departemen",
      "Saya suka menjaga komunikasi aktif dengan banyak kenalan profesional"
    ],
    R: [
      "Saya senang memikirkan konsep strategis dan perencanaan jangka panjang",
      "Saya suka menganalisis teori atau prinsip dasar di balik suatu sistem kerja",
      "Saya menikmati diskusi konseptual yang menuntut pemikiran mendalam",
      "Saya cenderung merancang kerangka pemikiran sebelum langsung bertindak",
      "Saya tertarik mempelajari ide-ide abstrak untuk meningkatkan strategi organisasi",
      "Saya lebih suka merumuskan konsep dan strategi daripada sekadar tugas rutin",
      "Saya sering memikirkan pola besar dan hubungan sebab-akibat jangka panjang",
      "Saya senang membaca atau mengkaji pendekatan baru secara teoritis",
      "Saya terdorong memahami alasan konseptual di balik setiap kebijakan kerja"
    ],
    D: [
      "Saya sangat menikmati pekerjaan yang menuntut ketelitian tinggi pada detail kecil",
      "Saya cermat memeriksa angka, dokumen, dan ejaan agar tidak ada kesalahan",
      "Saya sabar menelusuri data rinci yang sering terlewatkan oleh orang lain",
      "Saya merasa puas ketika laporan yang saya buat akurat hingga bagian terkecil",
      "Saya teliti memverifikasi kebenaran data sebelum mengirimkannya ke atasan",
      "Saya suka menangani pekerjaan teknis yang membutuhkan kecermatan tinggi",
      "Kesalahan kecil dalam dokumen atau angka mudah langsung terlihat oleh mata saya",
      "Saya nyaman menghabiskan waktu untuk memeriksa detail spesifikasi pekerjaan",
      "Ketepatan dan akurasi detail selalu menjadi prioritas utama hasil kerja saya"
    ],
    C: [
      "Saya selalu menyusun dokumen, jadwal, dan meja kerja secara rapi dan teratur",
      "Saya suka membuat sistem pengarsipan dan alur kerja yang sangat terstruktur",
      "Saya merasa jauh lebih efektif jika seluruh pekerjaan tertata menurut prioritas jelas",
      "Saya disiplin mencatat agenda dan memantau daftar tugas secara sistematis",
      "Ketidakteraturan dalam alur kerja membuat saya terdorong segera merapikannya",
      "Saya terbiasa merencanakan langkah kerja secara urut sebelum memulai eksekusi",
      "Saya menjaga kerapian berkas digital maupun fisik agar mudah ditemukan kapan saja",
      "Saya menyukai metode kerja yang terorganisir dengan tahapan yang jelas",
      "Keteraturan dan sistematika kerja membantu saya menjaga konsistensi mutu"
    ],
    E: [
      "Saya mampu tetap tenang dan tidak terpancing emosi saat menghadapi tekanan berat",
      "Saya jarang menunjukkan rasa kesal atau panik secara terbuka di tempat kerja",
      "Saya dapat mengendalikan reaksi perasaan agar tetap bersikap objektif",
      "Ketika dikritik keras, saya berusaha tetap kalem dan menanggapi secara rasional",
      "Saya cenderung menjaga ekspresi emosi tetap stabil dalam situasi konflik",
      "Rekan kerja melihat saya sebagai pribadi yang sabar dan tidak mudah meledak",
      "Saya tidak membiarkan suasana hati pribadi memengaruhi profesionalitas kerja",
      "Saya mampu berpikir jernih dan tenang meskipun situasi sekitar sedang tegang",
      "Saya lebih memilih menahan diri daripada meluapkan emosi secara spontan"
    ]
  };

  // 9 pernyataan unik untuk masing-masing 10 Need (45 pasang unik)
  const NEED_STATEMENTS = {
    N: [
      "Saya merasa tidak tenang sebelum menyelesaikan satu pekerjaan hingga tuntas",
      "Saya lebih suka menuntaskan tugas yang ada daripada langsung membuka tugas baru",
      "Saya memiliki dorongan kuat untuk menyelesaikan tanggung jawab sampai akhir",
      "Meninggalkan pekerjaan setengah jadi membuat pikiran saya terus terganggu",
      "Saya berkomitmen penuh merampungkan setiap proyek yang sudah saya mulai",
      "Saya lebih puas melihat satu tugas selesai sempurna daripada banyak tugas menggantung",
      "Saya berusaha keras memastikan tidak ada pekerjaan tersisa saat tenggat tiba",
      "Saya fokus menuntaskan pekerjaan satu per satu sampai benar-benar selesai",
      "Menyelesaikan tugas sampai tuntas memberi kepuasan pribadi yang besar bagi saya"
    ],
    A: [
      "Saya memiliki ambisi besar untuk meraih pencapaian dan karier setinggi mungkin",
      "Saya selalu menargetkan hasil kerja yang melampaui ekspektasi standar",
      "Saya terdorong untuk menjadi yang terbaik di bidang pekerjaan yang saya tekuni",
      "Target yang menantang justru memacu semangat saya untuk berprestasi lebih tinggi",
      "Saya ingin prestasi kerja saya terlihat unggul dibandingkan standar rata-rata",
      "Saya terus mencari peluang peningkatan jabatan atau prestasi profesional",
      "Mencapai target ambisius merupakan sumber motivasi terbesar dalam bekerja",
      "Saya tidak cepat puas dengan pencapaian biasa dan selalu mengejar target lebih tinggi",
      "Saya ingin dikenal sebagai pribadi berprestasi tinggi di organisasi"
    ],
    P: [
      "Saya senang memiliki wewenang untuk mengatur dan mengarahkan pekerjaan orang lain",
      "Saya merasa lebih nyaman jika saya memegang kendali atas jalannya kerja tim",
      "Saya ingin memastikan rekan kerja menjalankan tugas sesuai arahan yang saya tetapkan",
      "Saya terdorong memengaruhi cara kerja orang lain agar selaras dengan target",
      "Saya menyukai tanggung jawab mengawasi dan mengendalikan kinerja anggota tim",
      "Saya merasa paling efektif ketika saya diberi kuasa mengatur sumber daya tim",
      "Saya cenderung mengambil peran pengendali agar kualitas kerja tim tetap terjaga",
      "Saya ingin memiliki pengaruh nyata dalam menentukan apa yang harus dikerjakan tim",
      "Memegang kendali atas proses kerja tim memberi rasa kepastian bagi saya"
    ],
    X: [
      "Saya senang jika hasil kerja dan kontribusi saya mendapat perhatian terbuka",
      "Saya merasa lebih termotivasi bila prestasi saya diakui di hadapan banyak orang",
      "Saya nyaman tampil menonjol dan menjadi pusat perhatian dalam forum kerja",
      "Saya ingin gagasan dan kehadiran saya selalu diperhatikan oleh rekan maupun atasan",
      "Mendapat pujian dan pengakuan publik sangat meningkatkan semangat kerja saya",
      "Saya suka mengambil peran yang membuat kontribusi saya terlihat menonjol",
      "Saya merasa kurang bersemangat bila kerja keras saya berjalan tanpa disadari orang lain",
      "Saya senang menyampaikan ide di rapat agar kompetensi saya dikenal luas",
      "Diakui sebagai sosok penting dalam tim memberi dorongan besar bagi saya"
    ],
    B: [
      "Saya merasa paling nyaman menjadi bagian dari kelompok kerja yang kompak",
      "Saya ingin selalu diterima dengan baik dan dilibatkan dalam kebersamaan tim",
      "Loyalitas dan rasa memiliki terhadap tim sangat penting bagi ketenangan kerja saya",
      "Saya lebih suka bekerja bersama kelompok daripada bekerja sendirian terpisah",
      "Saya berusaha menjaga kekompakan agar tetap menjadi bagian solid dari tim",
      "Menjadi anggota tim yang diandalkan dan diterima kelompok membuat saya betah bekerja",
      "Saya senang berdiskusi dan menyelaraskan langkah bersama anggota kelompok lainnya",
      "Kebersamaan dalam tim kerja menjadi salah satu faktor terpenting bagi saya",
      "Saya merasa kurang nyaman jika harus bekerja terisolasi dari kelompok"
    ],
    O: [
      "Saya membutuhkan hubungan kerja yang hangat, akrab, dan saling peduli secara personal",
      "Saya senang menjalin kedekatan emosional yang tulus dengan rekan kerja",
      "Suasana kerja yang penuh kehangatan dan perhatian membuat kinerja saya optimal",
      "Saya peka terhadap perasaan rekan kerja dan ingin saling mendukung secara pribadi",
      "Saya merasa lebih nyaman bekerja dengan orang-orang yang akrab dan bersahabat",
      "Hubungan personal yang baik sama pentingnya dengan pencapaian target kerja",
      "Saya menyukai lingkungan kerja di mana anggota tim saling memperhatikan secara tulus",
      "Sikap yang terlalu dingin atau kaku membuat saya merasa kurang nyaman bekerja",
      "Saya menghargai kedekatan dan kepercayaan personal dalam hubungan kerja sehari-hari"
    ],
    Z: [
      "Saya cepat merasa bosan bila harus mengerjakan rutinitas yang sama setiap hari",
      "Saya membutuhkan variasi tugas, proyek baru, dan pembaruan cara kerja secara berkala",
      "Saya menyukai perubahan dinamis karena memberi kesempatan belajar hal-hal baru",
      "Saya terdorong mencoba metode atau pendekatan baru daripada cara lama yang statis",
      "Lingkungan kerja yang terus berkembang membuat saya jauh lebih bersemangat",
      "Saya kurang betah jika pekerjaan terlalu monoton tanpa ada variasi tantangan",
      "Saya senang mengeksplorasi inovasi dan perubahan sistem agar kerja lebih segar",
      "Perubahan tugas atau tanggung jawab baru justru menjaga antusiasme saya tetap tinggi",
      "Saya lebih menyukai pekerjaan yang penuh variasi dibanding tugas berulang yang tetap"
    ],
    K: [
      "Saya berani mempertahankan pendapat secara tegas meskipun berbeda dengan mayoritas",
      "Saya tidak segan menyampaikan kritik atau ketidaksetujuan secara langsung dan jujur",
      "Saya lebih memilih bersikap tegas menghadapi masalah daripada terus mengalah",
      "Ketika prinsip atau hasil kerja saya dipertanyakan, saya siap membelanya dengan lugas",
      "Saya merasa perlu bersikap asertif dan kuat agar tidak mudah diremehkan orang lain",
      "Saya berani menghadapi konfrontasi secara terbuka demi meluruskan persoalan kerja",
      "Saya tidak takut menyatakan penolakan bila suatu permintaan dirasa tidak wajar",
      "Ketegasan dalam mempertahankan argumen penting bagi saya untuk menjaga wibawa",
      "Saya siap berdebat secara sehat untuk memperjuangkan solusi yang saya yakini benar"
    ],
    F: [
      "Saya menghargai otoritas pimpinan dan berusaha setia mendukung arahannya",
      "Saya merasa nyaman bekerja di bawah pimpinan yang memberikan arahan jelas",
      "Mendukung visi atasan merupakan bentuk profesionalisme yang selalu saya jaga",
      "Saya kooperatif menjalankan keputusan pimpinan meskipun membutuhkan penyesuaian",
      "Saya menjaga sikap hormat dan loyal terhadap atasan dalam struktur organisasi",
      "Saya senang berkonsultasi dengan atasan untuk memastikan langkah saya sesuai harapan",
      "Saya berusaha menjadi bawahan yang dapat diandalkan dalam mengeksekusi arahan pimpinan",
      "Kepercayaan dan dukungan dari atasan sangat berarti bagi kenyamanan kerja saya",
      "Saya lebih memilih menyelaraskan langkah dengan pimpinan daripada berjalan sendiri"
    ],
    W: [
      "Saya merasa paling tenang bekerja bila tersedia SOP, pedoman, dan aturan yang jelas",
      "Saya menyukai kejelasan instruksi dan batasan wewenang sebelum memulai tugas",
      "Aturan kerja yang terperinci membantu saya menghindari kesalahan dan kebingungan",
      "Saya lebih nyaman bekerja dengan pengawasan dan standar prosedur yang terstruktur",
      "Tanpa panduan tertulis yang jelas, saya cenderung berhati-hati sebelum melangkah",
      "Saya menghargai kebijakan perusahaan yang menetapkan tata cara kerja secara rinci",
      "Saya suka mengetahui dengan pasti apa yang diharapkan dari setiap langkah kerja saya",
      "Prosedur baku dan instruksi terstruktur membuat hasil kerja saya jauh lebih konsisten",
      "Saya merasa terbantu oleh sistem kerja yang memiliki aturan dan kontrol yang tegas"
    ]
  };

  function buildBalancedPairs(dimList, stmtMap) {
    const rawPairs = [];
    for (let i = 0; i < dimList.length; i++) {
      for (let j = i + 1; j < dimList.length; j++) {
        rawPairs.push([dimList[i], dimList[j]]);
      }
    }
    // Urutkan deterministik supaya pasangan tidak berkelompok di satu dimensi saja
    const ordered = [];
    const copy = rawPairs.slice();
    while (copy.length) {
      ordered.push(copy.shift());
      if (copy.length) ordered.push(copy.pop());
    }

    const usedIdx = {};
    const aCount = {};
    dimList.forEach((d) => {
      usedIdx[d] = 0;
      aCount[d] = 0;
    });

    return ordered.map(([d1, d2], idx) => {
      // Seimbangkan frekuensi kemunculan di posisi A vs B (masing-masing 4-5 kali)
      let first = d1;
      let second = d2;
      if (aCount[d1] > aCount[d2] || (aCount[d1] === aCount[d2] && idx % 2 === 1)) {
        first = d2;
        second = d1;
      }
      aCount[first] += 1;

      const textA = stmtMap[first][usedIdx[first]++];
      const textB = stmtMap[second][usedIdx[second]++];
      return {
        a: { text: textA, dim: first },
        b: { text: textB, dim: second }
      };
    });
  }

  const rolePairs = buildBalancedPairs(["G", "L", "I", "T", "V", "S", "R", "D", "C", "E"], ROLE_STATEMENTS);
  const needPairs = buildBalancedPairs(["N", "A", "P", "X", "B", "O", "Z", "K", "F", "W"], NEED_STATEMENTS);

  // Interleave Role & Need pairs menjadi 90 soal bernomor 1..90
  const PAPI_QUESTIONS = [];
  for (let i = 0; i < 45; i++) {
    PAPI_QUESTIONS.push({ id: i * 2 + 1, group: "Role", ...rolePairs[i] });
    PAPI_QUESTIONS.push({ id: i * 2 + 2, group: "Need", ...needPairs[i] });
  }

  window.PAPI_AREAS = PAPI_AREAS;
  window.PAPI_WHEEL_ORDER = WHEEL_ORDER;
  window.PAPI_DIMENSIONS = PAPI_DIMENSIONS;
  window.PAPI_QUESTIONS = PAPI_QUESTIONS;
})();
