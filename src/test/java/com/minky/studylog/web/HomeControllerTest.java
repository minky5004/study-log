package com.minky.studylog.web;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.BDDMockito.given;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.view;

import com.minky.studylog.config.SecurityConfig;
import com.minky.studylog.service.SidebarService;
import com.minky.studylog.service.StudyLogService;
import com.minky.studylog.web.dto.StudyLogListItem;
import javax.sql.DataSource;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageImpl;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(HomeController.class)
@Import(SecurityConfig.class)
// SecurityConfig 가 remember-me 토큰 저장소를 함께 들고 오는데 화면 슬라이스에는 DB 가 없다.
// 여기서 재는 것은 권한 경계와 화면이지 토큰이 어디에 담기는가가 아니다 — 실제 저장소를
// 밟는 곳은 RememberMeTest 하나다
@MockitoBean(types = {DataSource.class, SidebarService.class})
@ActiveProfiles("test")
class HomeControllerTest {

    @Autowired MockMvc mockMvc;
    @MockitoBean StudyLogService studyLogService;

    @BeforeEach
    void emptyByDefault() {
        given(studyLogService.findAll(any(), any())).willReturn(new PageImpl<>(List.of()));
    }

    @Test
    @DisplayName("홈은 비로그인도 열림 — 배포 URL 을 처음 누른 사람이 닿는 자리")
    void homeIsPublic() throws Exception {
        mockMvc.perform(get("/"))
                .andExpect(status().isOk())
                .andExpect(view().name("home"));
    }

    /**
     * 잔디는 스크립트가 그리므로 자리가 통째로 사라져도 응답은 200 이다. 이름이 어긋나면
     * 화면에서만, 그것도 조용히 드러난다 — {@link StatsControllerTest} 와 같은 이유.
     *
     * <p>Chart.js 를 함께 보는 것은 그것이 판단이기 때문. 홈이 네 카드를 다 그리면 통계 화면과
     * 겹쳐 둘 다 존재 이유를 잃는다.
     */
    @Test
    @DisplayName("잔디 진입점이 실려 나감 · Chart.js CDN 은 부르지 않음")
    void carriesHeatmapHookWithoutChartJs() throws Exception {
        mockMvc.perform(get("/")).andExpect(content().string(Matchers.allOf(
                Matchers.containsString("data-chart=\"heatmap\""),
                Matchers.containsString("/js/stats.js"),
                Matchers.not(Matchers.containsString("chart.umd")))));
    }

    @Test
    @DisplayName("최근 CS 노트는 분야 이름과 머리말을 뗀 제목으로")
    void showsRecentNotes() throws Exception {
        given(studyLogService.findAll(argThat(cond -> "cs-note".equals(cond.getTag())), any()))
                .willReturn(new PageImpl<>(List.of(
                        new StudyLogListItem(7L, "CS · OSI 7계층", LocalDate.of(2026, 12, 14),
                                LocalTime.of(9, 0), LocalTime.of(10, 0), 60, "CS", 2L,
                                List.of("cs-note", "network"), "일곱 단계"))));

        mockMvc.perform(get("/")).andExpect(content().string(Matchers.allOf(
                Matchers.containsString("href=\"/logs/7\""),
                Matchers.containsString("<small>네트워크</small>"),
                Matchers.containsString("<strong>OSI 7계층</strong>"),
                Matchers.containsString("일곱 단계"))));
    }

    /**
     * 첫 방문자가 보는 화면이면서 노트가 하나도 없는 상태다 — 여기서 500 이 나면 배포 URL 을
     * 처음 누른 사람이 보는 것이 오류 화면이 된다.
     */
    @Test
    @DisplayName("노트가 없는 상태에서 200 · 빈 문구")
    void rendersEmptyState() throws Exception {
        mockMvc.perform(get("/"))
                .andExpect(status().isOk())
                .andExpect(content().string(Matchers.containsString("아직 올린 CS 노트가 없습니다")));
    }
}
