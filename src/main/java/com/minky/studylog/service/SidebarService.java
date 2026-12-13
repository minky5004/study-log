package com.minky.studylog.service;

import com.minky.studylog.domain.Category;
import com.minky.studylog.domain.CsField;
import com.minky.studylog.repository.StudyLogRepository;
import com.minky.studylog.repository.projection.CsNoteTag;
import com.minky.studylog.web.dto.Sidebar;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SidebarService {

    /** CS 는 위쪽 노트 목록이 따로 있어 개발 기록 쪽에는 싣지 않는다. */
    private static final String CS_KEY = Category.toKey("CS");

    private final StudyLogRepository studyLogRepository;

    public SidebarService(StudyLogRepository studyLogRepository) {
        this.studyLogRepository = studyLogRepository;
    }

    @Transactional(readOnly = true)
    public Sidebar sidebar() {
        return new Sidebar(noteGroups(), studyLogRepository.findCategoryCountsExcept(CS_KEY).stream()
                .map(row -> new Sidebar.CategoryLink(row.categoryId(), row.categoryName(), row.logCount()))
                .toList());
    }

    private List<Sidebar.NoteGroup> noteGroups() {
        Map<Long, List<CsNoteTag>> byNote = studyLogRepository.findCsNoteTags(CsField.NOTE_TAG).stream()
                .collect(Collectors.groupingBy(CsNoteTag::logId, LinkedHashMap::new, Collectors.toList()));

        Map<CsField, List<Sidebar.NoteLink>> byField = new EnumMap<>(CsField.class);
        byNote.forEach((id, rows) -> byField
                .computeIfAbsent(CsField.of(rows.stream().map(CsNoteTag::tag).toList()),
                        field -> new ArrayList<>())
                .add(new Sidebar.NoteLink(id, CsField.shortTitle(rows.getFirst().title()))));

        return byField.entrySet().stream()
                .map(entry -> new Sidebar.NoteGroup(entry.getKey(), entry.getValue()))
                .toList();
    }
}
