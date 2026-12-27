// the doors in mobile/engine/src/ffi.rs.
#pragma once
#include <stdbool.h>

/// starts the engine. `listener` is called from the engine's own thread, with
/// a string that is only valid during the call.
bool woofer_start(const char *config, void (*listener)(const char *news));
void woofer_send(const char *order);
void woofer_stop(void);
