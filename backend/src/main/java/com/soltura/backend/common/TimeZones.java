package com.soltura.backend.common;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.ZoneId;

public final class TimeZones {

    private TimeZones() {
    }

    public static ZoneId parse(String zone) {
        if (!ZoneId.getAvailableZoneIds().contains(zone)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown time zone");
        }
        return ZoneId.of(zone);
    }
}
