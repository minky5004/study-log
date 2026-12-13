package com.minky.studylog.web.dto;

import com.minky.studylog.domain.CsField;
import java.util.List;

/** 왼쪽 메뉴. 노트가 없는 분야는 목록에 없다. */
public record Sidebar(List<NoteGroup> noteGroups, List<CategoryLink> categories) {

    public record NoteGroup(CsField field, List<NoteLink> notes) {
    }

    public record NoteLink(Long id, String title) {
    }

    public record CategoryLink(Long categoryId, String name, long logCount) {

        public int colorIndex() {
            return CategoryPalette.indexOf(categoryId);
        }
    }
}
