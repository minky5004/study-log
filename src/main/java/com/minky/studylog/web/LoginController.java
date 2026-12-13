package com.minky.studylog.web;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/** 홈과 나눠 둔 것은 {@link SidebarAdvice} 때문 — 로그인 화면은 DB 없이도 떠야 해서 메뉴를 싣지 않는다. */
@Controller
public class LoginController {

    /** 로그인 화면은 뷰만 있으면 된다 — 자격증명 처리는 시큐리티 필터가 가져간다. */
    @GetMapping("/login")
    public String login() {
        return "login";
    }
}
