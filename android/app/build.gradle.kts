plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Signaturschlüssel nur per Umgebungsvariable (in GitHub Actions aus den Secrets, siehe README) – nie aus dem Repo.
// Ohne PF_KEYSTORE wird mit dem Debug-Schlüssel gebaut (nur zum lokalen Testen).
val ksFile = System.getenv("PF_KEYSTORE")?.takeIf { it.isNotEmpty() }?.let { file(it) }
val ksPassword = System.getenv("PF_KEYSTORE_PASSWORD")

android {
    namespace = "de.kumome.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "de.kumome.app"
        minSdk = 22          // Fire TV Stick (1. Gen) = Fire OS 5 / API 22
        targetSdk = 35
        // Version: bei einem Release-Tag (v1.2.3) genau diese, sonst Entwicklungsbuild "<version.txt>-build.<Nr>"
        val run = System.getenv("GITHUB_RUN_NUMBER") ?: "0"
        val base = rootProject.file("version.txt").readText().trim()
        // fortlaufend über alle Repos/Builds hinweg (Minuten seit 1970) – Updates werden nie als „älter“ abgelehnt
        versionCode = (System.currentTimeMillis() / 60_000).toInt()
        versionName = System.getenv("RELEASE_VERSION")?.takeIf { it.isNotEmpty() } ?: "$base-build.$run"
        buildConfigField("String", "REPO", "\"" + (System.getenv("UPDATE_REPO") ?: "byoernn/KumoMe") + "\"")
    }

    signingConfigs {
        if (ksFile != null && ksFile.exists()) {
            create("release") {
                storeFile = ksFile
                storePassword = ksPassword
                keyAlias = System.getenv("PF_KEY_ALIAS") ?: "kumome"
                keyPassword = ksPassword
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures { buildConfig = true }
    lint { checkReleaseBuilds = false; abortOnError = false }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("androidx.media3:media3-exoplayer:1.5.1")
    implementation("androidx.media3:media3-ui:1.5.1")
    implementation("androidx.media3:media3-exoplayer-hls:1.5.1")
    implementation("androidx.media3:media3-datasource:1.5.1")
}
