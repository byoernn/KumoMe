# KumoMe ☁

**Anime schauen & Manga lesen – mit deinem proxer.me-Konto.**

KumoMe ist eine aufgeräumte Oberfläche für [proxer.me](https://proxer.me) auf **Android-Smartphones, Tablets und Fire TV**.
Du schaust dort weiter, wo du aufgehört hast, die nächste Folge startet automatisch, und deine Proxer-Lesezeichen
erscheinen getrennt als **Watchlist** (Anime) und **Readlist** (Manga). Dazu gibt es die Season-Übersicht, Toplisten mit
Filtern und einen eingebauten Manga-Leser – bedienbar per Touch und per Fernbedienung.

> **Hinweis:** KumoMe ist eine **inoffizielle** App und steht in keiner Verbindung zu Proxer.Me.
> Die App bietet nur eine **andere Ansicht**: Alle Anime, Manga, Streams, Bilder und Texte stammen von proxer.me
> bzw. den dort eingebundenen Hostern; KumoMe speichert oder verbreitet selbst keine Inhalte.
> Du meldest dich direkt auf proxer.me an, es gelten die Regeln und Nutzungsbedingungen von Proxer.
> Fortschritt (Minute/Seite) bleibt lokal auf dem Gerät – es gibt keinen KumoMe-Server und kein Tracking.
> Wo die App auf die Proxer-Webseite wechselt, ist das mit „↗ proxer.me“ gekennzeichnet.
> Spenden über den Button in der App gehen direkt an Proxer.

## Funktionen

- **Anmeldung wird beim Start geprüft**: ohne gültiges Proxer-Konto erscheint direkt die Login-Maske (Original-Formular von proxer.me im KumoMe-Stil), mit Link zur Registrierung
- **Eigene Oberfläche** (Proxer-Seiten werden im Hintergrund in der Desktop-Version geladen und ausgewertet):
  - **Start**: Weiterschauen (mit Minute/Fortschritt), Lesezeichen, Wochenplan
  - **Season** mit Schnellwahl Letzte/Aktuelle/Nächste (sonst nur in der Desktop-Ansicht von Proxer)
  - **Wochenplan** (Anime-Kalender) auf der Startseite
  - **Detailseite** je Serie mit Reitern Episoden · Info · Verbindungen · Empfehlungen; Folgenliste mit „✓ Gesehen“ / „Bei 12:34“,
    Knöpfe „▶ Weiterschauen · Folge X · ab mm:ss“, „↺ Von vorn“, „＋ Zur Watchlist“ (umschaltbar: entfernt wieder) und „✓ Abgeschlossen“
  - **Anime**: zum Stöbern zuerst die Top 100, Suche mit Sortierung (z. B. Bewertung, Zugriffe) und Filtern
    – die Optionen werden aus Proxers eigenem Suchformular übernommen
  - **Lesezeichen**, **Mehr** (Einstellungen, Diagnose, Abmelden)
- **Eigener Video-Player** (Media3/ExoPlayer) für Proxer-Streams – auch per Fire-TV-Fernbedienung
  - setzt an der **gesehenen Minute** fort
  - **nächste Folge automatisch**: 25 s vor Ende Overlay mit 10-s-Countdown (Zurück = abbrechen), vorab geladen
  - „Intro +85 s“, „Nächste ⏭“, Mediatasten ⏮/⏭
- **Proxer-Lesezeichen („Watchlist: Diese Episode“) automatisch** beim Start einer Folge (abschaltbar)
- **Manga**: eigener Reiter mit Suche/Top 100, Kapitelliste und **eingebautem Leser** (Seiten untereinander,
  merkt sich die Seite, „Nächstes Kapitel“, setzt das Proxer-Lesezeichen „Readlist“ automatisch)
- **Watchlist & Readlist getrennt**: Proxers gemeinsame Lesezeichenliste wird in Anime (Watchlist) und Manga (Readlist) aufgeteilt
- **Stöbern** in Proxers Toplisten (Serien, Filme, OVAs, Laufend bzw. Manga, One-Shots) – sortiert nach Bewertung, Beliebtheit oder A–Z,
  Filter für Sprache, Genre, Status und Anfangsbuchstabe
- **Erweiterte Filter**: mehrere Genres (✓ enthalten / ✕ ausschließen), nur mit GerDub, Gesehenes/Gelesenes & Listen ausblenden
- **Spenden-Button** auf der Startseite – führt zur Proxer-Spendenseite, um die Community zu unterstützen
- **Captcha**: aufgeräumte Bestätigungsseite; nach dem Häkchen geht es automatisch zurück in die App
- **Mehrere Profile** („Wer schaut?“): jedes Profil mit eigenem Proxer-Konto, eigener Watchlist, eigenem Verlauf und Design –
  z. B. für die Familie auf einem Fire TV. Profilbilder aus eigenen Figuren (japanische Fabelwesen, Tiere, Ninja, Pirat …) mit Deko
- **Designs**: KumoMe, Proxer (mit dem aktuellen Banner der Startseite), Sakura, Matcha, Lavendel, Glut
- **Stabile Bildqualität**: misst die Leitung kurz und hält dann eine feste Qualität (mindestens 720p) statt ständig zu springen; ⚙ im Player für Auto/1080p/720p/480p
- **Schneller Start**: der Stream der nächsten Folge wird schon auf der Detailseite gesucht und gegen Ende vorgeladen; kleine Sun-Wukong-Animation beim ersten Laden
- **Updates in der App**: einmal am Tag wird auf GitHub nach einer neuen stabilen Version gesucht („Mehr → Nach Updates suchen“)
- **Diagnose senden** (Mehr): packt die ausgewerteten Proxer-Seiten in eine ZIP, falls etwas nicht erkannt wird; Diagnosemodus mit Protokoll und Test-Browser

## Installation

Die App gibt es nur hier auf GitHub – nicht im Play Store oder Amazon Appstore.

### Android (Handy/Tablet)
1. Unter [**Releases**](../../releases/latest) die Datei `KumoMe-x.y.z.apk` herunterladen.
2. Öffnen und „Installation aus unbekannten Quellen“ für den Browser bzw. Dateimanager erlauben.

**Automatische Updates mit [Obtainium](https://github.com/ImranR98/Obtainium):** In Obtainium „App hinzufügen“ und die Adresse
dieses Repos eintragen – Obtainium installiert neue Versionen direkt von den GitHub Releases.
Alternativ meldet sich KumoMe selbst, sobald eine neue Version da ist („Herunterladen“ lädt sie im Browser).

**Google Play Protect** prüft die App beim Installieren, weil sie nicht aus dem Play Store kommt – das ist normal.

### Fire TV
1. *Einstellungen → Mein Fire TV → Entwickleroptionen* öffnen (falls nicht sichtbar: unter *Info* 7× auf den Gerätenamen klicken).
2. Die App **Downloader** (kostenlos im Amazon Appstore) installieren und unter *Apps unbekannter Herkunft* erlauben.
3. In Downloader die Adresse der APK aus dem neuesten Release eingeben und installieren.
   Alternativ: `adb install KumoMe-x.y.z.apk` oder vom Handy mit „Send Files to TV“.
4. Updates: KumoMe zeigt auf der Startseite an, wenn eine neue Version da ist, samt Adresse für adb bzw. Downloader.
   Mit `adb install -r KumoMe-x.y.z.apk` bleiben Anmeldung und Verlauf erhalten.

### Anmelden
App öffnen → **Mit Proxer anmelden** → mit deinem Proxer-Konto einloggen. Die Anmeldung läuft direkt auf proxer.me.

### Versionen
- **Releases mit Versionsnummer** (z. B. `v1.0.0`) sind stabile Versionen – die App und Obtainium bieten nur diese an.
- Die Vorabversion **„latest“** wird bei jeder Änderung automatisch gebaut und ist nicht getestet.

## Grenzen

- Der eigene Player funktioniert nur mit **Proxer-Streams**. Folgen, die nur bei externen Hostern liegen,
  öffnen sich auf der Proxer-Seite selbst (ohne Minute und Auto-Next).
- Die App liest die Proxer-Webseite aus. Ändert Proxer den Seitenaufbau, müssen
  `android/app/src/main/assets/proxer.js`, `extract.js` bzw. `bookmark.js` angepasst werden –
  dafür in der App „Mehr → Diagnose senden“ nutzen.
- Fragt Proxer/Cloudflare nach einem Captcha, zeigt die App die Seite zum Lösen an.
- Der Manga-Leser erkennt die Seitenbilder heuristisch; klappt das nicht, hilft „Mehr → Diagnose senden“.
- Die gesehene Minute wird pro Gerät gespeichert (Handy und Fire TV getrennt), das Proxer-Lesezeichen ist überall gleich.

## Datenschutz

KumoMe hat keinen eigenen Server und kein Tracking. Kurz: Die App spricht nur mit **proxer.me** (und den dort eingebundenen
Stream-Servern) sowie einmal am Tag mit **GitHub** (Update-Prüfung). Details in [DATENSCHUTZ.md](DATENSCHUTZ.md).

## Fehler melden

Bitte ein [Issue](../../issues/new/choose) anlegen. Hilfreich ist die Diagnose-ZIP aus „Mehr → Diagnose senden“ –
**Achtung:** Sie enthält deinen Proxer-Benutzernamen und deine Lesezeichen; vor dem Hochladen ggf. prüfen.

## Projektstruktur

- `android/` – die App (Kotlin + HTML/JS-Oberfläche in `android/app/src/main/assets/`)
- `android/version.txt` – Versionsnummer der nächsten Version
- Release erstellen: `CHANGELOG.md` um einen Abschnitt `## 1.2.3` ergänzen und `android/version.txt` auf `1.2.3` setzen, dann auf `main` pushen –
  GitHub Actions baut, signiert und veröffentlicht die APK als Release `v1.2.3`. (Ein auf github.com veröffentlichter Release mit Tag `v1.2.3` geht auch.)
  Der Signaturschlüssel liegt als Secret (`ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`) im Repo.

## Lizenz

[GPL-3.0](LICENSE). KumoMe ist ein inoffizielles Fanprojekt. „Proxer“ und alle Inhalte (Anime, Manga, Bilder, Texte, Streams)
gehören ihren jeweiligen Rechteinhabern; sie sind nicht Teil dieses Repos und nicht von der Lizenz erfasst.
