package com.minky.studylog.web;

import com.minky.studylog.domain.CsField;
import com.minky.studylog.service.StudyLogService;
import com.minky.studylog.web.dto.StudyLogSearchCond;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class HomeController {

    private static final int RECENT_NOTES = 4;

    private final StudyLogService studyLogService;

    public HomeController(StudyLogService studyLogService) {
        this.studyLogService = studyLogService;
    }

    /**
     * 첫 화면. 최근 CS 노트와 잔디만 둔다 — 잔디는 통계 화면과 같은 {@code /api/stats/heatmap} 을
     * 스크립트가 부르고, 노트는 태그 검색과 같은 조회라 홈 전용 집계가 없다.
     */
    @GetMapping("/")
    public String home(Model model) {
        StudyLogSearchCond notes = new StudyLogSearchCond();
        notes.setTag(CsField.NOTE_TAG);
        model.addAttribute("notes", studyLogService.findAll(notes,
                PageRequest.of(0, RECENT_NOTES, StudyLogService.LATEST_FIRST)).getContent());
        return "home";
    }

    /** 로그인 화면은 뷰만 있으면 된다 — 자격증명 처리는 시큐리티 필터가 가져간다. */
    @GetMapping("/login")
    public String login() {
        return "login";
    }
}
