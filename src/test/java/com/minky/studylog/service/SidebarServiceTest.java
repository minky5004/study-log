package com.minky.studylog.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;

import com.minky.studylog.domain.CsField;
import com.minky.studylog.web.dto.Sidebar;
import com.minky.studylog.web.dto.StudyLogForm;
import java.time.LocalDate;
import java.time.LocalTime;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class SidebarServiceTest {

    @Autowired SidebarService sidebarService;
    @Autowired StudyLogService studyLogService;

    @Test
    @DisplayName("표식 태그가 붙은 기록만 분야별로 · 분야는 정해진 순서 · 노트는 공부한 순서")
    void groupsOnlyMarkedLogsByField() {
        create("CS · TCP 연결", 2, "CS", "cs-note,network,tcp");
        create("CS · OSI 7계층", 1, "CS", "osi,network,cs-note");
        create("CS · 큐", 3, "CS", "cs-note,data-structure");
        create("CS · 예전에 쓴 기록", 4, "CS", "network");

        assertThat(sidebarService.sidebar().noteGroups())
                .extracting(Sidebar.NoteGroup::field, group -> group.notes().stream()
                        .map(Sidebar.NoteLink::title).toList().toString())
                .containsExactly(tuple(CsField.DATA_STRUCTURE, "[큐]"),
                        tuple(CsField.NETWORK, "[OSI 7계층, TCP 연결]"));
    }

    @Test
    @DisplayName("분야 태그를 빠뜨린 노트는 사라지지 않고 기타로")
    void keepsNoteWithoutFieldTag() {
        create("CS · 무엇", 1, "CS", "cs-note");

        assertThat(sidebarService.sidebar().noteGroups())
                .extracting(Sidebar.NoteGroup::field).containsExactly(CsField.ETC);
    }

    @Test
    @DisplayName("개발 기록은 많이 쓴 분야부터 · CS 는 제외")
    void countsCategoriesExceptCs() {
        create("가", 1, "Python", null);
        create("나", 1, "Spring", null);
        create("다", 2, "spring", null);
        create("CS · 큐", 3, "cs", null);

        assertThat(sidebarService.sidebar().categories())
                .extracting(Sidebar.CategoryLink::name, Sidebar.CategoryLink::logCount)
                .containsExactly(tuple("Spring", 2L), tuple("Python", 1L));
    }

    private void create(String title, int day, String category, String tags) {
        StudyLogForm form = new StudyLogForm();
        form.setTitle(title);
        form.setStudyDate(LocalDate.of(2026, 12, day));
        form.setStartTime(LocalTime.of(9, 0));
        form.setEndTime(LocalTime.of(10, 0));
        form.setCategoryName(category);
        form.setTagsCsv(tags);
        studyLogService.create(form);
    }
}
