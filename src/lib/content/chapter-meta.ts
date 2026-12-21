/**
 * Chapter metadata authored for this platform.
 * - verseCount: 700-verse vulgate (Śaṅkara / Gita Press). Sum is asserted in tests.
 * - Titles and summaries are ORIGINAL platform text (status: draft_review_pending)
 *   and must be reviewed by a qualified Sanskrit/Marathi editor before marking verified.
 */
export type ChapterMeta = {
  number: number;
  verseCount: number;
  titleEnglish: string;
  titleMarathi: string;
  summaryEn: string;
  summaryMr: string;
};

export const CHAPTER_META: ChapterMeta[] = [
  { number: 1, verseCount: 47, titleEnglish: "Arjuna's Despondency", titleMarathi: "अर्जुनाचा विषाद",
    summaryEn: "On the field of Kurukṣetra the two armies stand ready. Arjuna asks Kṛṣṇa to place the chariot between them, sees teachers, kinsmen and friends on both sides, and is overcome by grief and doubt. He lays down his bow, unwilling to fight.",
    summaryMr: "कुरुक्षेत्रावर दोन्ही सैन्ये युद्धासाठी सज्ज आहेत. अर्जुन श्रीकृष्णाला रथ दोन्ही सैन्यांच्या मध्ये उभा करण्यास सांगतो. समोर गुरू, आप्त आणि मित्र पाहून तो शोक आणि संभ्रमाने व्याकुळ होतो आणि धनुष्य खाली ठेवतो." },
  { number: 2, verseCount: 72, titleEnglish: "The Yoga of Knowledge (Sāṅkhya)", titleMarathi: "आत्मज्ञानाचा योग",
    summaryEn: "Arjuna becomes Kṛṣṇa's disciple. Kṛṣṇa teaches that the Self is eternal and is not slain when the body dies, introduces action without attachment to its fruits (karma-yoga), and describes the person of steady wisdom (sthita-prajña).",
    summaryMr: "अर्जुन श्रीकृष्णाचा शिष्य होतो. श्रीकृष्ण सांगतात की आत्मा नित्य आहे, शरीर नष्ट झाले तरी तो नष्ट होत नाही. फळाची आसक्ती न ठेवता कर्म करण्याचा (कर्मयोग) उपदेश आणि स्थितप्रज्ञ व्यक्तीचे वर्णन या अध्यायात आहे." },
  { number: 3, verseCount: 43, titleEnglish: "The Yoga of Action", titleMarathi: "कर्माचा योग",
    summaryEn: "No one can remain without acting even for a moment. Kṛṣṇa explains action performed as yajña (offering), the example set by the wise for the world, and identifies desire and anger, born of rajas, as the inner enemy.",
    summaryMr: "कोणीही क्षणभरही कर्म केल्याशिवाय राहू शकत नाही. यज्ञभावनेने केलेले कर्म, लोकसंग्रहासाठी ज्ञानी व्यक्तीचे आदर्श आचरण आणि रजोगुणातून जन्मलेले काम व क्रोध हे अंतर्गत शत्रू यांचे विवेचन या अध्यायात आहे." },
  { number: 4, verseCount: 42, titleEnglish: "The Yoga of Knowledge, Action and Renunciation", titleMarathi: "ज्ञान, कर्म आणि संन्यास यांचा योग",
    summaryEn: "Kṛṣṇa reveals the ancient lineage of this yoga and why he manifests in every age to protect dharma. He explains action, inaction and wrong action, the many forms of yajña, and the purifying power of knowledge.",
    summaryMr: "श्रीकृष्ण या योगाची प्राचीन परंपरा आणि धर्मरक्षणासाठी युगानुयुगे होणाऱ्या अवताराचे कारण सांगतात. कर्म, अकर्म आणि विकर्म, यज्ञाचे विविध प्रकार आणि ज्ञानाची पावित्र्य देणारी शक्ती यांचे वर्णन येथे आहे." },
  { number: 5, verseCount: 29, titleEnglish: "The Yoga of Renunciation of Action", titleMarathi: "कर्मसंन्यासाचा योग",
    summaryEn: "Arjuna asks whether renunciation or the yoga of action is better. Kṛṣṇa answers that both lead to the highest good but that disciplined action is easier, and describes the equal vision and inner peace of the one who has realised Brahman.",
    summaryMr: "संन्यास श्रेष्ठ की कर्मयोग, असा प्रश्न अर्जुन विचारतो. दोन्ही कल्याणकारक असले तरी कर्मयोग अधिक सुलभ आहे, असे श्रीकृष्ण सांगतात आणि ब्रह्मज्ञानी व्यक्तीची समदृष्टी व अंतःशांती वर्णन करतात." },
  { number: 6, verseCount: 47, titleEnglish: "The Yoga of Meditation", titleMarathi: "ध्यानाचा योग",
    summaryEn: "Kṛṣṇa teaches that one must lift oneself by oneself, and gives practical instruction for meditation: the seat, posture, moderation in food and sleep, and steadying the restless mind through practice (abhyāsa) and dispassion (vairāgya).",
    summaryMr: "मनुष्याने स्वतःच स्वतःचा उद्धार करावा, असे सांगून श्रीकृष्ण ध्यानाचे व्यावहारिक मार्गदर्शन करतात: आसन, बसण्याची पद्धत, आहार-निद्रेतील संयम आणि अभ्यास व वैराग्य यांद्वारे चंचल मनाला स्थिर करणे." },
  { number: 7, verseCount: 30, titleEnglish: "The Yoga of Knowledge and Realisation", titleMarathi: "ज्ञान आणि विज्ञान यांचा योग",
    summaryEn: "Kṛṣṇa describes his lower and higher natures, how everything is strung on him like pearls on a thread, the divine māyā made of the three guṇas, and the four kinds of people who worship him.",
    summaryMr: "श्रीकृष्ण आपल्या अपरा आणि परा प्रकृतीचे वर्णन करतात. धाग्यात ओवलेल्या मण्यांप्रमाणे सर्व काही त्यांच्यात ओवलेले आहे, त्रिगुणात्मक माया आणि चार प्रकारचे भक्त यांचे विवेचन येथे आहे." },
  { number: 8, verseCount: 28, titleEnglish: "The Yoga of the Imperishable Brahman", titleMarathi: "अविनाशी ब्रह्माचा योग",
    summaryEn: "Answering Arjuna's questions about Brahman, adhyātma, karma and the time of death, Kṛṣṇa teaches that whatever one remembers at the end shapes what one attains, and urges constant remembrance.",
    summaryMr: "ब्रह्म, अध्यात्म, कर्म आणि मृत्यूसमयी स्मरण याविषयीच्या अर्जुनाच्या प्रश्नांची उत्तरे देताना श्रीकृष्ण सांगतात की अंतकाळी ज्याचे स्मरण होते त्यानुसार गती मिळते; म्हणून सतत स्मरण ठेवावे." },
  { number: 9, verseCount: 34, titleEnglish: "The Yoga of Sovereign Knowledge and Sovereign Secret", titleMarathi: "राजविद्या आणि राजगुह्याचा योग",
    summaryEn: "Kṛṣṇa calls this the king of knowledge and the king of secrets. He pervades all yet is not contained by it, and he accepts with love even a leaf, a flower, a fruit or water offered with devotion.",
    summaryMr: "श्रीकृष्ण या ज्ञानाला राजविद्या आणि राजगुह्य म्हणतात. ते सर्व व्यापून आहेत तरीही त्यात बद्ध नाहीत. भक्तीने अर्पण केलेले पान, फूल, फळ किंवा पाणीही ते प्रेमाने स्वीकारतात." },
  { number: 10, verseCount: 42, titleEnglish: "The Yoga of Divine Manifestations", titleMarathi: "दिव्य विभूतींचा योग",
    summaryEn: "Kṛṣṇa describes himself as the source of all, and at Arjuna's request names his foremost manifestations (vibhūti) among gods, sages, rivers, mountains and more, concluding that the whole universe rests in a fraction of him.",
    summaryMr: "श्रीकृष्ण स्वतःला सर्वांचे उगमस्थान म्हणून वर्णन करतात आणि अर्जुनाच्या विनंतीवरून देव, ऋषी, नद्या, पर्वत इत्यादींतील आपल्या प्रमुख विभूती सांगतात. संपूर्ण विश्व त्यांच्या एका अंशात स्थित आहे, असा समारोप होतो." },
  { number: 11, verseCount: 55, titleEnglish: "The Vision of the Universal Form", titleMarathi: "विश्वरूप दर्शनाचा योग",
    summaryEn: "Granted divine sight, Arjuna beholds Kṛṣṇa's cosmic form, awe-inspiring and terrible, containing all worlds and time itself. Shaken, he praises and begs forgiveness, and Kṛṣṇa resumes his gentle human form.",
    summaryMr: "दिव्य दृष्टी मिळाल्यावर अर्जुन श्रीकृष्णाचे विश्वरूप पाहतो, ज्यात सर्व लोक आणि काळ सामावलेले आहेत. भयचकित होऊन तो स्तुती करतो आणि क्षमा मागतो; त्यानंतर श्रीकृष्ण पुन्हा सौम्य मानवी रूप धारण करतात." },
  { number: 12, verseCount: 20, titleEnglish: "The Yoga of Devotion", titleMarathi: "भक्तीचा योग",
    summaryEn: "Arjuna asks which worshippers are best: those devoted to the personal form or to the unmanifest. Kṛṣṇa praises loving devotion, offers a graded path of practice, and lists the qualities of the devotee dear to him.",
    summaryMr: "सगुण उपासक श्रेष्ठ की निर्गुण उपासक, असा प्रश्न अर्जुन विचारतो. श्रीकृष्ण प्रेमपूर्ण भक्तीची प्रशंसा करतात, साधनेचा क्रमिक मार्ग सांगतात आणि त्यांना प्रिय असलेल्या भक्ताची लक्षणे वर्णन करतात." },
  { number: 13, verseCount: 34, titleEnglish: "The Yoga of the Field and the Knower of the Field", titleMarathi: "क्षेत्र आणि क्षेत्रज्ञ यांच्या विवेकाचा योग",
    summaryEn: "The body is called the field (kṣetra) and the one who knows it the knower of the field (kṣetrajña). Kṛṣṇa lists the qualities that constitute knowledge, and distinguishes prakṛti (nature) from puruṣa (the conscious Self).",
    summaryMr: "शरीराला क्षेत्र आणि त्याला जाणणाऱ्याला क्षेत्रज्ञ म्हणतात. ज्ञानाची लक्षणे सांगून श्रीकृष्ण प्रकृती आणि पुरुष यांतील भेद स्पष्ट करतात." },
  { number: 14, verseCount: 27, titleEnglish: "The Yoga of the Three Guṇas", titleMarathi: "तीन गुणांच्या विभागाचा योग",
    summaryEn: "Sattva, rajas and tamas bind the embodied being in different ways. Kṛṣṇa describes the signs of each and the marks of one who has gone beyond the guṇas (guṇātīta).",
    summaryMr: "सत्त्व, रज आणि तम हे तीन गुण जीवाला वेगवेगळ्या प्रकारे बांधतात. प्रत्येक गुणाची लक्षणे आणि गुणातीत व्यक्तीची लक्षणे श्रीकृष्ण सांगतात." },
  { number: 15, verseCount: 20, titleEnglish: "The Yoga of the Supreme Person", titleMarathi: "परम पुरुषाचा योग",
    summaryEn: "The world is pictured as an aśvattha tree with roots above, to be cut with the axe of detachment. Kṛṣṇa describes the perishable and the imperishable, and himself as the Supreme Person (Puruṣottama) beyond both.",
    summaryMr: "संसाराचे वर्णन ऊर्ध्वमूल अश्वत्थ वृक्ष म्हणून केले आहे, जो वैराग्याच्या शस्त्राने तोडावा. क्षर आणि अक्षर यांचे वर्णन करून श्रीकृष्ण स्वतःला त्यापलीकडील पुरुषोत्तम म्हणून सांगतात." },
  { number: 16, verseCount: 24, titleEnglish: "The Divine and Demonic Natures", titleMarathi: "दैवी आणि आसुरी संपत्तीच्या विभागाचा योग",
    summaryEn: "Kṛṣṇa lists the divine qualities that lead to freedom and the demonic qualities that lead to bondage, names desire, anger and greed as the threefold gate to ruin, and points to scripture as the guide for action.",
    summaryMr: "मुक्तीकडे नेणारे दैवी गुण आणि बंधनाकडे नेणारे आसुरी गुण श्रीकृष्ण सांगतात. काम, क्रोध आणि लोभ हे नरकाचे तीन दरवाजे आहेत आणि कर्तव्य-अकर्तव्य ठरवण्यासाठी शास्त्र प्रमाण आहे, असे ते सांगतात." },
  { number: 17, verseCount: 28, titleEnglish: "The Three Kinds of Faith", titleMarathi: "त्रिविध श्रद्धेचा योग",
    summaryEn: "Faith takes the shape of one's nature. Kṛṣṇa describes sāttvika, rājasa and tāmasa forms of faith, food, sacrifice, austerity and giving, and explains the meaning of Om Tat Sat.",
    summaryMr: "मनुष्याची श्रद्धा त्याच्या स्वभावानुसार असते. सात्त्विक, राजस आणि तामस श्रद्धा, आहार, यज्ञ, तप आणि दान यांचे वर्णन करून श्रीकृष्ण ॐ तत् सत् यांचा अर्थ सांगतात." },
  { number: 18, verseCount: 78, titleEnglish: "The Yoga of Liberation through Renunciation", titleMarathi: "मोक्ष आणि संन्यासाचा योग",
    summaryEn: "Kṛṣṇa distinguishes renunciation (saṃnyāsa) from relinquishment (tyāga), analyses knowledge, action, doer, intellect, resolve and happiness by the three guṇas, and gives his final teaching of surrender. Arjuna's doubts are dispelled and he resolves to act.",
    summaryMr: "श्रीकृष्ण संन्यास आणि त्याग यांतील भेद सांगतात, ज्ञान, कर्म, कर्ता, बुद्धी, धृती आणि सुख यांचे त्रिगुणानुसार विश्लेषण करतात आणि शरणागतीचा अंतिम उपदेश देतात. अर्जुनाचा मोह नष्ट होतो आणि तो कर्तव्य करण्यास सिद्ध होतो." },
];
