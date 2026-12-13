package com.minky.studylog.repository.projection;

/** CS 노트 하나의 태그 하나. 본문은 길어서 메뉴를 그릴 때마다 읽지 않는다. */
public record CsNoteTag(Long logId, String title, String tag) {
}
