package com.minky.studylog.repository.projection;

/** 분야별 기록 수. */
public record CategoryCount(Long categoryId, String categoryName, long logCount) {
}
