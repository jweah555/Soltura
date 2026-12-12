package com.soltura.backend.offline;

import java.time.Instant;
import java.util.UUID;

public record OfflineCheckoutResponse(UUID id, String deviceName, Instant startedAt) {
}
