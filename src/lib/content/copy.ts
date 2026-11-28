/**
 * Every piece of site text, in the three languages the site speaks.
 * The admin "Teks situs" tab edits these by key; a stored override replaces
 * the bundled value for that key only. Add a key here and it shows up in the
 * admin automatically, grouped by the part before the first dot.
 *
 * House style: casual, first person, lowercase English like Kou writes it.
 * No em dashes anywhere.
 */
export const LANGS = ['en', 'ja', 'id'] as const;
export type Lang = (typeof LANGS)[number];
export type L = Record<Lang, string>;

export const LANG_LABEL: Record<Lang, string> = { en: 'EN', ja: 'JP', id: 'ID' };

const l = (en: string, ja: string, id: string): L => ({ en, ja, id });

export const COPY = {
  'meta.title': l('Zeikou · vocal covers & mixing', 'Zeikou · 歌ってみた & ミックス', 'Zeikou · cover vokal & mixing'),
  'meta.description': l(
    'Zeikou sings jpop, vocaloid and anisong covers and mixes vocals for other singers. a solo mix is 150k.',
    'Zeikouの歌ってみたとミックス依頼のページ。J-POP、ボカロ、アニソン。ソロのミックスは150k。',
    'Zeikou nyanyi cover jpop, vocaloid, dan anisong, plus nerima jasa mixing vokal. mixing solo 150k.',
  ),

  'nav.works': l('songs', '作品', 'lagu'),
  'nav.mixing': l('mixing', 'ミックス', 'mixing'),
  'nav.faq': l('faq', 'Q&A', 'faq'),
  'nav.request': l('request a mix', 'ミックスを依頼', 'pesan mixing'),

  'hero.kicker': l('utaite · covers · mixing', '歌い手 · 歌ってみた · ミックス', 'utaite · cover · mixing'),
  'hero.tag': l('you can call me Kou.', 'コウって呼んでください。', 'panggil aja Kou.'),
  'hero.sub': l(
    'i sing jpop, vocaloid and anisong, and i mix vocals for other singers too.',
    'J-POP、ボカロ、アニソンを歌っています。ほかの歌い手さんのミックスも受けています。',
    'aku nyanyi jpop, vocaloid, sama anisong. aku juga bantu mixing vokal penyanyi lain.',
  ),
  'hero.listen': l('play the latest', '最新曲を聴く', 'putar yang terbaru'),
  'hero.nowPlaying': l('now playing', '再生中', 'lagi diputar'),
  'hero.idle': l('nothing playing yet', 'まだ何も再生していません', 'belum ada yang diputar'),

  'works.title': l('the tracklist', 'トラックリスト', 'daftar lagu'),
  'works.sub': l(
    'covers on my channel, songs with friends, and mixes i did for other singers.',
    '自分のチャンネルの歌ってみた、友達とのコラボ、ほかの歌い手さんに頼まれたミックス。',
    'cover di channelku, lagu bareng teman, dan hasil mixing buat penyanyi lain.',
  ),
  'works.tab.covers': l('covers', '歌ってみた', 'cover'),
  'works.tab.collab': l('collabs', 'コラボ', 'kolab'),
  'works.tab.mixing': l('mixed by me', 'ミックス担当', 'hasil mixing'),
  'works.empty': l('nothing here yet.', 'まだありません。', 'belum ada apa-apa di sini.'),
  'works.openChannel': l('open the channel', 'チャンネルを見る', 'buka channel'),
  'works.feedDown': l(
    "youtube didn't answer, so this is the last list i saved.",
    'YouTubeから取得できなかったので、前回保存したリストを表示しています。',
    'youtube lagi nggak jawab, jadi ini daftar terakhir yang kesimpan.',
  ),
  'works.video': l('video', '動画', 'video'),
  'works.audio': l('audio only', '音声のみ', 'audio aja'),
  'works.vocal': l('vocal', 'ボーカル', 'vokal'),
  'works.with': l('with', '共演', 'bareng'),
  'works.views': l('views', '回再生', 'x ditonton'),
  'works.external': l('opens in a new tab', '新しいタブで開きます', 'buka di tab baru'),

  'mixing.title': l('mixing', 'ミックス', 'mixing'),
  'mixing.sub': l(
    "send me the dry vocal and the instrumental. i'll take it from there.",
    'ドライのボーカルとオケを送ってください。あとはこちらで仕上げます。',
    'kirim vokal mentah sama instrumentalnya, sisanya aku yang urus.',
  ),
  'mixing.badge': l('solo track', 'ソロ曲', 'lagu solo'),
  'mixing.price': l('150k', '150k', '150k'),
  'mixing.unit': l('/ song', '/ 1曲', '/ lagu'),
  'mixing.note': l(
    'one voice, one track. duets and group songs get quoted per song.',
    '1人・1曲の料金です。デュエットや複数人の曲は曲ごとに見積もります。',
    'satu suara, satu lagu. duet atau lagu rame-rame harganya dihitung per lagu.',
  ),
  'mixing.includedTitle': l('what you get', '含まれるもの', 'yang kamu dapat'),
  'mixing.excludedTitle': l('not on me', '含まれないもの', 'bukan bagianku'),
  'mixing.excluded': l(
    "finding the instrumental, recording the vocal, and anything on the video side. bring those and we're good.",
    'オケ探し、ボーカル録音、動画まわりは含まれません。そこだけ用意してもらえれば大丈夫です。',
    'nyari instrumental, rekaman vokal, dan urusan video. siapin itu dulu, sisanya aman.',
  ),
  'mixing.cta': l('open a request', '依頼する', 'mulai pesan'),
  'mixing.mail': l('or just email', 'メールでもどうぞ', 'atau email aja'),
  'mixing.listen': l('hear a few mixes', 'ミックスした曲を聴く', 'dengerin hasil mixingnya'),
  'mixing.desk': l('go on, push the faders', 'フェーダー、動かしてみて', 'coba geser fadernya'),

  'faq.title': l('before you ask', 'よくある質問', 'sebelum nanya'),
  'faq.sub': l('the things people ask before sending a file.', '依頼の前によく聞かれること。', 'hal yang sering ditanya sebelum kirim file.'),

  'cta.title': l('got a track sitting unfinished?', '途中で止まっている曲、ありませんか?', 'ada lagu yang belum kelar?'),
  'cta.sub': l(
    'send it over with a rough idea of what you want. i read every message and reply within a day or two.',
    'どんな感じにしたいか、ざっくりでいいので一緒に送ってください。メッセージは全部読んで、1〜2日で返信します。',
    'kirim aja, sekalian kasih gambaran maunya kayak gimana. semua pesan aku baca dan biasanya kubalas dalam 1-2 hari.',
  ),
  'cta.button': l('request a mix', 'ミックスを依頼', 'pesan mixing'),

  'footer.line': l('vocal covers & mixing', '歌ってみた & ミックス', 'cover vokal & mixing'),

  'request.title': l('request a mix', 'ミックスの依頼', 'pesan mixing'),
  'request.lead': l(
    'this opens your email app with everything filled in. nothing is sent until you hit send there.',
    'メールアプリが開いて、内容が入力された状態になります。送信ボタンを押すまで送られません。',
    'ini bakal buka aplikasi email kamu dengan isian yang udah terisi. belum kekirim sampai kamu pencet kirim di sana.',
  ),
  'request.name': l('name', 'お名前', 'nama'),
  'request.namePh': l('what should i call you', '呼び名', 'mau dipanggil apa'),
  'request.contact': l('contact (email / X / discord)', '連絡先 (メール / X / Discord)', 'kontak (email / X / discord)'),
  'request.contactPh': l('you@email.com or @handle', 'you@email.com または @ID', 'kamu@email.com atau @username'),
  'request.deadline': l('deadline', '締め切り', 'deadline'),
  'request.deadlinePh': l('e.g. 2 weeks, or flexible', '例: 2週間後、特になし', 'misal 2 minggu, atau santai'),
  'request.refs': l('links', 'リンク', 'link'),
  'request.refsPh': l('instrumental, raw vocal, reference songs', 'オケ、ボーカル素材、参考曲', 'instrumental, vokal mentah, lagu referensi'),
  'request.brief': l('the idea', 'イメージ', 'idenya'),
  'request.briefPh': l('song title, the vibe, anything i should know', '曲名、雰囲気、伝えておきたいこと', 'judul lagu, vibe-nya, apa aja yang perlu aku tahu'),
  'request.send': l('write the email', 'メールを作成', 'tulis email'),
  'request.note': l('or email me directly', '直接メールでもOK', 'atau langsung email'),
  'request.close': l('close', '閉じる', 'tutup'),
} satisfies Record<string, L>;

export type CopyKey = keyof typeof COPY;
export const COPY_KEYS = Object.keys(COPY) as CopyKey[];

/** Admin grouping labels (Indonesian, since the admin is in Indonesian). */
export const COPY_GROUPS: Record<string, string> = {
  meta: 'SEO (judul tab & deskripsi)',
  nav: 'Navbar',
  hero: 'Hero (paling atas)',
  works: 'Daftar lagu',
  mixing: 'Mixing & harga',
  faq: 'FAQ (judul)',
  cta: 'Ajakan penutup',
  footer: 'Footer',
  request: 'Form pesan mixing',
};

export const DEFAULT_FAQ: { q: L; a: L }[] = [
  {
    q: l('do you only mix covers?', 'カバー曲だけですか?', 'cuma nerima mixing cover?'),
    a: l(
      "mostly covers, yeah. originals are fine too. if you're not sure it fits, send it anyway and i'll tell you.",
      'ほとんどはカバーですが、オリジナル曲も大丈夫です。迷ったらとりあえず送ってください。',
      'kebanyakan cover, tapi lagu original juga boleh. kalau ragu, kirim aja dulu nanti aku kabarin.',
    ),
  },
  {
    q: l('how long does it take?', 'どれくらいかかりますか?', 'berapa lama jadinya?'),
    a: l(
      "a few days to a week, depending on the queue. if you have a hard date, say it in the first message and i'll tell you straight away if it works.",
      '混み具合によりますが、数日から1週間ほどです。締め切りがある場合は最初のメッセージで教えてください。間に合うかすぐお返事します。',
      'beberapa hari sampai seminggu, tergantung antrean. kalau ada tanggal pasti, bilang di pesan pertama biar langsung kukabarin bisa atau nggak.',
    ),
  },
  {
    q: l('how do i pay?', '支払いは?', 'bayarnya gimana?'),
    a: l(
      '150k for a solo track, paid up front. duets and group songs depend on how many voices there are, so ask.',
      'ソロ曲は150kで前払いです。デュエットや複数人の曲は人数によって変わるので、気軽に聞いてください。',
      '150k buat lagu solo, bayar di depan. duet atau lagu rame-rame tergantung jumlah suaranya, tanya aja.',
    ),
  },
  {
    q: l("what if i don't like the mix?", '仕上がりが気に入らなかったら?', 'kalau hasilnya kurang sreg?'),
    a: l(
      "that's what the rough mix is for. revisions happen over DM and i don't count them, within reason.",
      'そのためにラフを先にお送りします。修正はDMで受けていて、常識の範囲なら回数は数えていません。',
      'makanya ada rough mix dulu. revisi lewat DM dan nggak kuhitung, asal masih wajar.',
    ),
  },
  {
    q: l('can i use your cover audio?', 'カバーの音源を使ってもいいですか?', 'boleh pakai audio cover-mu?'),
    a: l(
      'ask me first, and credit me wherever you post it.',
      'まず一言ください。使うときはクレジットをお願いします。',
      'izin dulu ya, terus cantumin namaku di mana pun kamu posting.',
    ),
  },
];

export const DEFAULT_INCLUDED: L[] = [
  l('mixing, timing and pitch fixes included', 'ミックス (タイミング・ピッチ修正込み)', 'mixing, sudah termasuk rapihin timing dan pitch'),
  l('mastering, so it sits right next to the songs around it', '他の曲と並べても違和感のないマスタリング', 'mastering biar volumenya pas sama lagu lain'),
  l('WAV and MP3 files', 'WAVとMP3で納品', 'file WAV dan MP3'),
  l('revisions over DM', '修正はDMで', 'revisi lewat DM'),
];
