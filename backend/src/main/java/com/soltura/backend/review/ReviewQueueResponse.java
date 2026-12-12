package com.soltura.backend.review;

import com.soltura.backend.card.CardResponse;

import java.util.List;

public record ReviewQueueResponse(long dueCount, long newCount, List<CardResponse> cards) {
}
