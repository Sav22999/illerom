import java.util.Properties

plugins {
    id("com.android.application")
}

// Signing data for the release build: keystore.properties (git-ignored, see keystore.properties.sample)
val keystoreProps = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

android {
    namespace = "com.saverio.openbistro"
    compileSdk = 36

    defaultConfig {
        // The applicationId is the identity of the app on Google Play: it can never change after the first upload
        applicationId = "com.saverio.openbistro"
        minSdk = 24
        targetSdk = 36
        versionCode = 1
        versionName = "1.0.0"
    }

    signingConfigs {
        if (keystoreProps.getProperty("storeFile") != null) {
            create("release") {
                storeFile = file(keystoreProps.getProperty("storeFile"))
                storePassword = keystoreProps.getProperty("storePassword")
                keyAlias = keystoreProps.getProperty("keyAlias")
                keyPassword = keystoreProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfigs.findByName("release")?.let { signingConfig = it }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    // Runs shell.js before the scripts of the page (WebViewCompat.addDocumentStartJavaScript)
    implementation("androidx.webkit:webkit:1.14.0")
}
