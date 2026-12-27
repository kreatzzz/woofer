# Rust finds these by name.
-keep class com.usewoofer.engine.Native { *; }
-keep interface com.usewoofer.engine.Listener { *; }
-keep class * implements com.usewoofer.engine.Listener { *; }
