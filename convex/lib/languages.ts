// Shared by backend and app (pure data).
// `voice`: Azure neural voice for server-side pronunciation (none for Belarusian, Esperanto, Latin → device TTS).
// `tts`: locale for the phone's own speech engine, the fallback. `articles`: hint shown in the Add form.
export type Language = { code: string; name: string; native: string; flag: string; tts: string; voice?: string; articles?: string };

export const LANGUAGES: Language[] = [
  { code: "en", name: "English", native: "English", flag: "🇬🇧", tts: "en-US", voice: "en-US-JennyNeural" },
  { code: "de", name: "German", native: "Deutsch", flag: "🇩🇪", tts: "de-DE", voice: "de-DE-KatjaNeural", articles: "der / die / das" },
  { code: "ro", name: "Romanian", native: "Română", flag: "🇷🇴", tts: "ro-RO", voice: "ro-RO-AlinaNeural", articles: "un / o" },
  { code: "uk", name: "Ukrainian", native: "Українська", flag: "🇺🇦", tts: "uk-UA", voice: "uk-UA-PolinaNeural" },
  { code: "fr", name: "French", native: "Français", flag: "🇫🇷", tts: "fr-FR", voice: "fr-FR-DeniseNeural", articles: "le / la / l'" },
  { code: "es", name: "Spanish", native: "Español", flag: "🇪🇸", tts: "es-ES", voice: "es-ES-ElviraNeural", articles: "el / la" },
  { code: "it", name: "Italian", native: "Italiano", flag: "🇮🇹", tts: "it-IT", voice: "it-IT-ElsaNeural", articles: "il / lo / la" },
  { code: "pt", name: "Portuguese", native: "Português", flag: "🇵🇹", tts: "pt-PT", voice: "pt-PT-RaquelNeural", articles: "o / a" },
  { code: "nl", name: "Dutch", native: "Nederlands", flag: "🇳🇱", tts: "nl-NL", voice: "nl-NL-ColetteNeural", articles: "de / het" },
  { code: "pl", name: "Polish", native: "Polski", flag: "🇵🇱", tts: "pl-PL", voice: "pl-PL-ZofiaNeural" },
  { code: "cs", name: "Czech", native: "Čeština", flag: "🇨🇿", tts: "cs-CZ", voice: "cs-CZ-VlastaNeural" },
  { code: "sk", name: "Slovak", native: "Slovenčina", flag: "🇸🇰", tts: "sk-SK", voice: "sk-SK-ViktoriaNeural" },
  { code: "hu", name: "Hungarian", native: "Magyar", flag: "🇭🇺", tts: "hu-HU", voice: "hu-HU-NoemiNeural" },
  { code: "sv", name: "Swedish", native: "Svenska", flag: "🇸🇪", tts: "sv-SE", voice: "sv-SE-SofieNeural", articles: "en / ett" },
  { code: "no", name: "Norwegian", native: "Norsk", flag: "🇳🇴", tts: "nb-NO", voice: "nb-NO-PernilleNeural", articles: "en / ei / et" },
  { code: "da", name: "Danish", native: "Dansk", flag: "🇩🇰", tts: "da-DK", voice: "da-DK-ChristelNeural", articles: "en / et" },
  { code: "fi", name: "Finnish", native: "Suomi", flag: "🇫🇮", tts: "fi-FI", voice: "fi-FI-NooraNeural" },
  { code: "is", name: "Icelandic", native: "Íslenska", flag: "🇮🇸", tts: "is-IS", voice: "is-IS-GudrunNeural" },
  { code: "el", name: "Greek", native: "Ελληνικά", flag: "🇬🇷", tts: "el-GR", voice: "el-GR-AthinaNeural", articles: "ο / η / το" },
  { code: "tr", name: "Turkish", native: "Türkçe", flag: "🇹🇷", tts: "tr-TR", voice: "tr-TR-EmelNeural" },
  { code: "bg", name: "Bulgarian", native: "Български", flag: "🇧🇬", tts: "bg-BG", voice: "bg-BG-KalinaNeural" },
  { code: "hr", name: "Croatian", native: "Hrvatski", flag: "🇭🇷", tts: "hr-HR", voice: "hr-HR-GabrijelaNeural" },
  { code: "sr", name: "Serbian", native: "Српски", flag: "🇷🇸", tts: "sr-RS", voice: "sr-RS-SophieNeural" },
  { code: "sl", name: "Slovenian", native: "Slovenščina", flag: "🇸🇮", tts: "sl-SI", voice: "sl-SI-PetraNeural" },
  { code: "lt", name: "Lithuanian", native: "Lietuvių", flag: "🇱🇹", tts: "lt-LT", voice: "lt-LT-OnaNeural" },
  { code: "lv", name: "Latvian", native: "Latviešu", flag: "🇱🇻", tts: "lv-LV", voice: "lv-LV-EveritaNeural" },
  { code: "et", name: "Estonian", native: "Eesti", flag: "🇪🇪", tts: "et-EE", voice: "et-EE-AnuNeural" },
  { code: "ru", name: "Russian", native: "Русский", flag: "🇷🇺", tts: "ru-RU", voice: "ru-RU-SvetlanaNeural" },
  { code: "be", name: "Belarusian", native: "Беларуская", flag: "🇧🇾", tts: "be-BY" },
  { code: "ca", name: "Catalan", native: "Català", flag: "🇦🇩", tts: "ca-ES", voice: "ca-ES-JoanaNeural", articles: "el / la" },
  { code: "eu", name: "Basque", native: "Euskara", flag: "🇪🇸", tts: "eu-ES", voice: "eu-ES-AinhoaNeural" },
  { code: "ga", name: "Irish", native: "Gaeilge", flag: "🇮🇪", tts: "ga-IE", voice: "ga-IE-OrlaNeural" },
  { code: "cy", name: "Welsh", native: "Cymraeg", flag: "🏴󠁧󠁢󠁷󠁬󠁳󠁿", tts: "cy-GB", voice: "cy-GB-NiaNeural" },
  { code: "sq", name: "Albanian", native: "Shqip", flag: "🇦🇱", tts: "sq-AL", voice: "sq-AL-AnilaNeural" },
  { code: "mk", name: "Macedonian", native: "Македонски", flag: "🇲🇰", tts: "mk-MK", voice: "mk-MK-MarijaNeural" },
  { code: "ka", name: "Georgian", native: "ქართული", flag: "🇬🇪", tts: "ka-GE", voice: "ka-GE-EkaNeural" },
  { code: "hy", name: "Armenian", native: "Հայերեն", flag: "🇦🇲", tts: "hy-AM", voice: "hy-AM-AnahitNeural" },
  { code: "ar", name: "Arabic", native: "العربية", flag: "🇸🇦", tts: "ar-SA", voice: "ar-SA-ZariyahNeural" },
  { code: "he", name: "Hebrew", native: "עברית", flag: "🇮🇱", tts: "he-IL", voice: "he-IL-HilaNeural" },
  { code: "fa", name: "Persian", native: "فارسی", flag: "🇮🇷", tts: "fa-IR", voice: "fa-IR-DilaraNeural" },
  { code: "hi", name: "Hindi", native: "हिन्दी", flag: "🇮🇳", tts: "hi-IN", voice: "hi-IN-SwaraNeural" },
  { code: "bn", name: "Bengali", native: "বাংলা", flag: "🇧🇩", tts: "bn-BD", voice: "bn-BD-NabanitaNeural" },
  { code: "ur", name: "Urdu", native: "اردو", flag: "🇵🇰", tts: "ur-PK", voice: "ur-PK-UzmaNeural" },
  { code: "zh", name: "Chinese", native: "中文", flag: "🇨🇳", tts: "zh-CN", voice: "zh-CN-XiaoxiaoNeural" },
  { code: "ja", name: "Japanese", native: "日本語", flag: "🇯🇵", tts: "ja-JP", voice: "ja-JP-NanamiNeural" },
  { code: "ko", name: "Korean", native: "한국어", flag: "🇰🇷", tts: "ko-KR", voice: "ko-KR-SunHiNeural" },
  { code: "vi", name: "Vietnamese", native: "Tiếng Việt", flag: "🇻🇳", tts: "vi-VN", voice: "vi-VN-HoaiMyNeural" },
  { code: "th", name: "Thai", native: "ไทย", flag: "🇹🇭", tts: "th-TH", voice: "th-TH-PremwadeeNeural" },
  { code: "id", name: "Indonesian", native: "Bahasa Indonesia", flag: "🇮🇩", tts: "id-ID", voice: "id-ID-GadisNeural" },
  { code: "ms", name: "Malay", native: "Bahasa Melayu", flag: "🇲🇾", tts: "ms-MY", voice: "ms-MY-YasminNeural" },
  { code: "tl", name: "Tagalog", native: "Tagalog", flag: "🇵🇭", tts: "fil-PH", voice: "fil-PH-BlessicaNeural" },
  { code: "sw", name: "Swahili", native: "Kiswahili", flag: "🇰🇪", tts: "sw-KE", voice: "sw-KE-ZuriNeural" },
  { code: "eo", name: "Esperanto", native: "Esperanto", flag: "🟢", tts: "eo" },
  { code: "la", name: "Latin", native: "Latina", flag: "🏛️", tts: "la" },
];

const BY_CODE = new Map(LANGUAGES.map((l) => [l.code, l]));
export const isLanguage = (code: string) => BY_CODE.has(code);
export const lang = (code: string): Language =>
  BY_CODE.get(code) ?? { code, name: code, native: code, flag: "🌐", tts: code };

export const DEFAULT_LEARN = "de";
export const DEFAULT_NATIVE = "en";
