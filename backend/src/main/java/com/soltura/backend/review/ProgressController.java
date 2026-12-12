package com.soltura.backend.review;

import com.soltura.backend.auth.CurrentUserId;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/progress")
public class ProgressController {

    private final ProgressService progressService;

    public ProgressController(ProgressService progressService) {
        this.progressService = progressService;
    }

    @GetMapping
    public ProgressResponse progress(@CurrentUserId Long userId, @RequestParam(defaultValue = "UTC") String zone) {
        return progressService.progress(userId, zone);
    }
}
