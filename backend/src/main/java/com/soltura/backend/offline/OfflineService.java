package com.soltura.backend.offline;

import com.soltura.backend.deck.DeckService;
import com.soltura.backend.review.ReviewService;
import com.soltura.backend.review.StudyLock;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class OfflineService {

    private final JdbcClient jdbcClient;
    private final DeckService deckService;
    private final ReviewService reviewService;
    private final StudyLock studyLock;

    public OfflineService(
            JdbcClient jdbcClient, DeckService deckService, ReviewService reviewService, StudyLock studyLock) {
        this.jdbcClient = jdbcClient;
        this.deckService = deckService;
        this.reviewService = reviewService;
        this.studyLock = studyLock;
    }

    private record Checkout(UUID id, String deviceName, Instant startedAt, boolean ended, boolean synced) {

        OfflineCheckoutResponse toResponse() {
            return new OfflineCheckoutResponse(id, deviceName, startedAt);
        }
    }

    @Transactional(readOnly = true)
    public List<OfflineCardResponse> cards(Long userId, Long deckId) {
        deckService.findOwned(userId, deckId);
        return jdbcClient.sql("""
                        select c.card_id, c.front, c.back, p.state, p.step, p.stability, p.difficulty,
                            p.due_at, p.last_reviewed_at, p.reps
                        from cards c
                        left join card_progress p on p.card_id = c.card_id and p.user_id = ?
                        where c.deck_id = ?
                        order by c.card_id
                        """)
                .param(userId)
                .param(deckId)
                .query(OfflineService::card)
                .list();
    }

    @Transactional(readOnly = true)
    public Optional<OfflineCheckoutResponse> current(Long userId) {
        return findActive(userId).map(Checkout::toResponse);
    }

    @Transactional
    public OfflineCheckoutResponse start(Long userId, StartCheckoutRequest request) {
        studyLock.holdExclusively(userId);
        Optional<Checkout> active = findActive(userId);
        if (active.isPresent()) {
            if (active.get().id().equals(request.id())) {
                return active.get().toResponse();
            }
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "You’re already studying offline on your " + active.get().deviceName() + ".");
        }
        int created = jdbcClient.sql("""
                        insert into offline_checkouts (checkout_id, user_id, device_name, started_at)
                        values (?, ?, ?, clock_timestamp())
                        on conflict (checkout_id) do nothing
                        """)
                .param(request.id())
                .param(userId)
                .param(request.deviceName().strip())
                .update();
        if (created == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This offline session has already ended.");
        }
        return findActive(userId).orElseThrow().toResponse();
    }

    @Transactional
    public FinishCheckoutResponse finish(Long userId, UUID checkoutId, FinishCheckoutRequest request) {
        studyLock.holdExclusively(userId);
        Checkout checkout = find(userId, checkoutId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Offline session not found"));
        if (checkout.synced()) {
            return new FinishCheckoutResponse(request.reviews().size(), 0);
        }
        if (checkout.ended()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "This offline session was unlocked on another device.");
        }
        int saved = reviewService.saveOfflineReviews(userId, request.reviews(), checkout.startedAt());
        end(userId, checkoutId, true);
        return new FinishCheckoutResponse(saved, request.reviews().size() - saved);
    }

    @Transactional
    public void unlock(Long userId, UUID checkoutId) {
        studyLock.holdExclusively(userId);
        end(userId, checkoutId, false);
    }

    private void end(Long userId, UUID checkoutId, boolean synced) {
        jdbcClient.sql("""
                        update offline_checkouts set ended_at = clock_timestamp(), synced = ?
                        where checkout_id = ? and user_id = ? and ended_at is null
                        """)
                .param(synced)
                .param(checkoutId)
                .param(userId)
                .update();
    }

    private Optional<Checkout> findActive(Long userId) {
        return jdbcClient.sql("select * from offline_checkouts where user_id = ? and ended_at is null")
                .param(userId)
                .query(OfflineService::checkout)
                .optional();
    }

    private Optional<Checkout> find(Long userId, UUID checkoutId) {
        return jdbcClient.sql("select * from offline_checkouts where user_id = ? and checkout_id = ?")
                .param(userId)
                .param(checkoutId)
                .query(OfflineService::checkout)
                .optional();
    }

    private static Checkout checkout(ResultSet row, int index) throws SQLException {
        return new Checkout(
                row.getObject("checkout_id", UUID.class),
                row.getString("device_name"),
                instant(row, "started_at"),
                row.getObject("ended_at") != null,
                row.getBoolean("synced"));
    }

    private static OfflineCardResponse card(ResultSet row, int index) throws SQLException {
        String state = row.getString("state");
        OfflineCardResponse.Progress progress = state == null ? null : new OfflineCardResponse.Progress(
                state,
                row.getObject("step", Integer.class),
                row.getDouble("stability"),
                row.getDouble("difficulty"),
                instant(row, "due_at"),
                instant(row, "last_reviewed_at"),
                row.getInt("reps"));
        return new OfflineCardResponse(row.getLong("card_id"), row.getString("front"), row.getString("back"), progress);
    }

    private static Instant instant(ResultSet row, String column) throws SQLException {
        return row.getObject(column, OffsetDateTime.class).toInstant();
    }
}
