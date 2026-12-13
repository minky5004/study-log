package com.minky.studylog.domain;

import java.util.Arrays;
import java.util.Collection;

/**
 * CS 노트의 세부 분야. 선언 순서가 왼쪽 메뉴에 나오는 순서다.
 * <p>
 * 새 컬럼 대신 태그로 가른다 — CS 노트도 공부 시간을 가진 기록 하나라 따로 저장하면 통계와
 * 백업이 둘로 갈라진다. {@link #NOTE_TAG} 가 붙은 기록만 노트로 보는 것은 예전부터 쌓인 분야
 * CS 기록이 메뉴에 섞이지 않게 하기 위해서다.
 */
public enum CsField {

    DATA_STRUCTURE("data-structure", "자료구조"),
    ALGORITHM("algorithm", "알고리즘"),
    COMPUTER_ARCHITECTURE("computer-architecture", "컴퓨터구조"),
    OS("os", "운영체제"),
    NETWORK("network", "네트워크"),
    DATABASE("database", "데이터베이스"),
    PROGRAMMING_LANGUAGE("programming-language", "프로그래밍 언어"),
    SECURITY("security", "보안"),
    /** 분야 태그를 빠뜨린 노트. 메뉴에서 통째로 사라지면 빠뜨린 것을 알 길이 없다. */
    ETC("", "기타");

    public static final String NOTE_TAG = "cs-note";

    private static final String TITLE_PREFIX = "CS · ";

    private final String tag;
    private final String label;

    CsField(String tag, String label) {
        this.tag = tag;
        this.label = label;
    }

    /** 노트가 아닌 기록이면 {@code null}. */
    public static CsField of(Collection<String> tags) {
        if (!tags.contains(NOTE_TAG)) {
            return null;
        }
        return Arrays.stream(values()).filter(field -> tags.contains(field.tag)).findFirst().orElse(ETC);
    }

    /** 노트 제목은 {@code CS · 주제} 로 저장된다. CS 노트 안에서는 앞부분이 같은 말의 반복이라 뗀다. */
    public static String shortTitle(String title) {
        return title.startsWith(TITLE_PREFIX) ? title.substring(TITLE_PREFIX.length()) : title;
    }

    public String getLabel() {
        return label;
    }
}
