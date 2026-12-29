# ToolKliq Native Modules
-keep class com.mindkliq.toolkliq.native.** { *; }

# React Native & Hermes
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
-keepclassmembers class * {
    @com.facebook.react.bridge.ReactMethod <methods>;
}

# Reanimated & Worklets
-keep class com.swmansion.reanimated.** { *; }
-keep class com.swmansion.worklets.** { *; }

# FastImage / Glide
-keep public class * implements com.bumptech.glide.module.GlideModule
-keep public class * extends com.bumptech.glide.module.AppGlideModule
-keep public enum com.bumptech.glide.load.ImageHeaderParser$** {
    **[] $VALUES;
    public *;
}

# Notifee
-keep class app.notifee.** { *; }
-dontwarn app.notifee.**

# MMKV & Nitro
-keep class com.margelo.nitro.** { *; }
-keep class com.tencent.mmkv.** { *; }

# Google Mobile Ads
-keep class com.google.android.gms.ads.** { *; }
-dontwarn com.google.android.gms.ads.**

# SVG & Gesture Handler
-keep class com.horcrux.svg.** { *; }
-keep class com.swmansion.gesturehandler.** { *; }

# AndroidX Room, WorkManager & Startup (prevents R8 full mode from stripping reflected <init>() constructors)
-keep class * extends androidx.room.RoomDatabase {
    <init>();
}
-keep class androidx.work.impl.WorkDatabase_Impl { *; }
-keep class * extends androidx.work.ListenableWorker {
    <init>(android.content.Context, androidx.work.WorkerParameters);
}
-keep class * implements androidx.startup.Initializer {
    <init>();
}
