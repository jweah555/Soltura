package com.soltura.backend.review;

import java.util.List;

public record ReviewQueueResponse(long dueCount, long newCount, List<QueuedCardResponse> cards) {
}
