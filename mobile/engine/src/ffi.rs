//! The doors Kotlin and Swift knock on.
//!
//! One engine runs per process: Android may recreate the screen and iOS may
//! reload the interface, and neither should interrupt the music.

use std::sync::{Arc, Mutex};

use crate::{Bridge, Listener};

static ENGINE: Mutex<Option<Bridge>> = Mutex::new(None);

/// Starts the engine. One already running says how things stand instead.
fn start(config: &str, listener: Listener) -> bool {
    let mut engine = crate::lock(&ENGINE);
    if let Some(engine) = engine.as_ref() {
        engine.retell();
        return true;
    }
    match serde_json::from_str(config) {
        Ok(config) => {
            *engine = Some(Bridge::start(config, Arc::clone(&listener)));
            true
        }
        Err(error) => {
            log::error!("unreadable engine settings: {error}");
            false
        }
    }
}

fn send(order: &str) {
    if let Some(engine) = crate::lock(&ENGINE).as_ref() {
        engine.send(order);
    }
}

fn stop() {
    // taken out first, so nothing waits on the lock while the engine ends.
    let engine = crate::lock(&ENGINE).take();
    drop(engine);
}

#[cfg(target_os = "android")]
mod android {
    use super::*;
    use jni::objects::{GlobalRef, JClass, JObject, JString, JValue};
    use jni::sys::jboolean;
    use jni::{JNIEnv, JavaVM};

    fn text(env: &mut JNIEnv, string: &JString) -> String {
        env.get_string(string).map(Into::into).unwrap_or_default()
    }

    /// Hands one piece of news to the Java listener.
    fn tell(vm: &JavaVM, listener: &GlobalRef, news: &str) {
        let Ok(mut env) = vm.attach_current_thread_as_daemon() else {
            return;
        };
        // the engine's threads never return to Java, so nothing else would
        // free what is made here.
        let told = env.with_local_frame(4, |env| {
            let news = env.new_string(news)?;
            env.call_method(
                listener,
                "onNews",
                "(Ljava/lang/String;)V",
                &[JValue::Object(&news)],
            )?;
            jni::errors::Result::Ok(())
        });
        if told.is_err() {
            let _ = env.exception_describe();
            let _ = env.exception_clear();
        }
    }

    #[unsafe(no_mangle)]
    extern "system" fn Java_com_usewoofer_engine_Native_start(
        mut env: JNIEnv,
        _class: JClass,
        context: JObject,
        config: JString,
        listener: JObject,
    ) -> jboolean {
        static ONCE: std::sync::Once = std::sync::Once::new();
        ONCE.call_once(|| {
            android_logger::init_once(
                android_logger::Config::default()
                    .with_tag("Woofer")
                    .with_max_level(log::LevelFilter::Info),
            );
            if let (Ok(vm), Ok(context)) = (env.get_java_vm(), env.new_global_ref(&context)) {
                // safety: both pointers stay valid because the reference is
                // never released.
                unsafe {
                    ndk_context::initialize_android_context(
                        vm.get_java_vm_pointer().cast(),
                        context.as_obj().as_raw().cast(),
                    );
                }
                std::mem::forget(context);
            }
        });
        let config = text(&mut env, &config);
        let (Ok(vm), Ok(listener)) = (env.get_java_vm(), env.new_global_ref(listener)) else {
            return 0;
        };
        start(&config, Arc::new(move |news| tell(&vm, &listener, &news))).into()
    }

    #[unsafe(no_mangle)]
    extern "system" fn Java_com_usewoofer_engine_Native_send(
        mut env: JNIEnv,
        _class: JClass,
        order: JString,
    ) {
        let order = text(&mut env, &order);
        send(&order);
    }

    #[unsafe(no_mangle)]
    extern "system" fn Java_com_usewoofer_engine_Native_stop(_env: JNIEnv, _class: JClass) {
        stop();
    }
}

#[cfg(not(target_os = "android"))]
mod c {
    use super::*;
    use std::ffi::{CStr, CString, c_char};

    /// Reads a C string; null is the empty one.
    ///
    /// # Safety
    /// `text` is null or points at a string that ends in a zero byte.
    unsafe fn read(text: *const c_char) -> String {
        if text.is_null() {
            return String::new();
        }
        unsafe { CStr::from_ptr(text) }
            .to_string_lossy()
            .into_owned()
    }

    /// Starts the engine. `listener` is called from the engine's own thread,
    /// with a string that is only valid during the call.
    ///
    /// # Safety
    /// `config` is a string that ends in a zero byte.
    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn woofer_start(
        config: *const c_char,
        listener: extern "C" fn(*const c_char),
    ) -> bool {
        let config = unsafe { read(config) };
        start(
            &config,
            Arc::new(move |news| {
                if let Ok(news) = CString::new(news) {
                    listener(news.as_ptr());
                }
            }),
        )
    }

    /// Carries out one order.
    ///
    /// # Safety
    /// `order` is a string that ends in a zero byte.
    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn woofer_send(order: *const c_char) {
        send(&unsafe { read(order) });
    }

    /// Ends playback and waits for the engine to be gone.
    #[unsafe(no_mangle)]
    pub extern "C" fn woofer_stop() {
        stop();
    }
}
