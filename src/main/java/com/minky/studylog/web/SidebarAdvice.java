package com.minky.studylog.web;

import com.minky.studylog.service.SidebarService;
import com.minky.studylog.web.dto.Sidebar;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ModelAttribute;

/**
 * 왼쪽 메뉴를 화면 컨트롤러에만 싣는다.
 * <p>
 * 대상을 하나씩 적는 것은 스프링의 오류 컨트롤러도 {@code @Controller} 라서다. 전체에 걸면 DB 가
 * 끊겨 나온 500 화면이 메뉴를 그리려고 다시 DB 를 찾는다. 통계 JSON 과 백업 내려받기도 메뉴가
 * 필요 없다.
 */
@ControllerAdvice(assignableTypes = {HomeController.class, StudyLogController.class,
        StudyPlanController.class, StatsController.class, ImportController.class})
public class SidebarAdvice {

    private final SidebarService sidebarService;

    public SidebarAdvice(SidebarService sidebarService) {
        this.sidebarService = sidebarService;
    }

    @ModelAttribute("sidebar")
    Sidebar sidebar() {
        return sidebarService.sidebar();
    }
}
