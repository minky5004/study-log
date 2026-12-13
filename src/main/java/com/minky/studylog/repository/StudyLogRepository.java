package com.minky.studylog.repository;

import com.minky.studylog.domain.StudyLog;
import com.minky.studylog.repository.projection.CategoryCount;
import com.minky.studylog.repository.projection.CategoryTotal;
import com.minky.studylog.repository.projection.CsNoteTag;
import com.minky.studylog.repository.projection.DailyTotal;
import com.minky.studylog.repository.projection.StartTimeSlice;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface StudyLogRepository extends JpaRepository<StudyLog, Long> {

    /** 분야는 상세 머리글에 늘 함께 나가므로 한 번에 가져온다. */
    @Query("select l from StudyLog l join fetch l.category where l.id = :id")
    Optional<StudyLog> findWithCategoryById(@Param("id") Long id);

    /**
     * 목록 한 페이지를 분야와 함께 읽는다. 조건이 전부 {@code null} 이면 전체 조회라
     * 무조건 목록과 검색 결과가 같은 경로를 탄다.
     *
     * <p>{@code join fetch} 대상이 {@code @ManyToOne} 이라 페이징과 함께 써도 메모리 페이징으로
     * 떨어지지 않는다. 태그는 컬렉션이라 fetch join 하지 않는다 — 카티전 곱과 메모리 페이징을
     * 부르므로 {@code @BatchSize} 로 묶어 읽는 편이 낫다.
     *
     * <p>정렬은 {@code Pageable} 이 소유한다. 쿼리에 {@code order by} 를 박으면 중복된다.
     *
     * <p><b>두 쿼리의 조건은 함께 움직여야 한다.</b> count 가 본문보다 넓게 세면 총 건수가
     * 부풀고, 목록 화면의 마지막 페이지 리다이렉트가 멈춰 빈 페이지 링크가 남는다.
     *
     * <p>분야는 표시 이름이 아니라 정규화 키로 맞춘다 — 키 파생은
     * {@link com.minky.studylog.domain.Category#toKey}가 소유하고 공백 축약까지 포함하므로
     * SQL 의 {@code lower()} 로 대신하면 붙여넣은 전각 공백이 든 분야명이 걸리지 않는다.
     * 키워드는 표기를 보존할 대상이 아니라 {@code lower()} 로 족하다.
     *
     * <p>{@code coalesce} 는 요약·노트가 비어도 제목 일치 기록이 남게 한다 — 세 칸을
     * 이어붙여 한 번에 훑는 형태로 바꾸면 빈 칸 하나가 행 전체를 떨어뜨린다.
     *
     * <p>키워드는 이미 {@code %} 로 감싸고 특수문자를 이스케이프한 뒤 <b>소문자로 내린</b>
     * 패턴으로 받는다 — 감싸기를 쿼리 쪽 {@code concat} 에 두면 이스케이프한 자리와 갈라져
     * 한쪽만 고치는 경로가 생긴다. {@code escape} 문자는 서비스의 이스케이프 규칙과 짝이다.
     *
     * <p><b>파라미터를 {@code lower()} 로 감싸지 않는다.</b> 검색어가 없는 전체 조회에서
     * PostgreSQL 이 타입 없는 {@code null} 을 {@code bytea} 로 추론해 목록이 통째로 죽는다.
     * 그래서 소문자화는 {@code StudyLogService.likePattern} 이 소유한다 — 거기서 빼면 대문자로
     * 친 검색어가 조용히 0건이 되므로 둘은 함께 움직인다.
     *
     * <p><b>기간 두 개만 {@code cast} 를 쓴다.</b> pgjdbc 는 날짜를 타입 미지정으로 실어 보내고
     * 서버가 쓰이는 자리에서 타입을 정하는데, {@code :from is null} 에는 정할 근거가 없어
     * {@code could not determine data type of parameter} 로 검색 전체가 죽는다. 문자열 조건은
     * 바인딩에 타입이 실려 같은 형태여도 걸리지 않으므로 그쪽까지 감싸지 않는다.
     * <b>둘 다 H2 에서는 끝까지 초록이었다</b> — 이 쿼리가 리포지토리 테스트를 실제 PostgreSQL
     * 위로 옮긴 이유다.
     */
    @Query(value = """
            select l from StudyLog l
            join fetch l.category c
            where (:keywordPattern is null
                   or lower(l.title) like :keywordPattern escape '\\'
                   or lower(coalesce(l.summary, '')) like :keywordPattern escape '\\'
                   or lower(coalesce(l.note, '')) like :keywordPattern escape '\\')
              and (:categoryKey is null or c.nameKey = :categoryKey)
              and (:tag is null or :tag member of l.tags)
              and (cast(:from as LocalDate) is null or l.studyDate >= :from)
              and (cast(:to as LocalDate) is null or l.studyDate <= :to)
            """,
            countQuery = """
            select count(l) from StudyLog l
            where (:keywordPattern is null
                   or lower(l.title) like :keywordPattern escape '\\'
                   or lower(coalesce(l.summary, '')) like :keywordPattern escape '\\'
                   or lower(coalesce(l.note, '')) like :keywordPattern escape '\\')
              and (:categoryKey is null or l.category.nameKey = :categoryKey)
              and (:tag is null or :tag member of l.tags)
              and (cast(:from as LocalDate) is null or l.studyDate >= :from)
              and (cast(:to as LocalDate) is null or l.studyDate <= :to)
            """)
    Page<StudyLog> search(@Param("keywordPattern") String keywordPattern,
                          @Param("categoryKey") String categoryKey,
                          @Param("tag") String tag,
                          @Param("from") LocalDate from,
                          @Param("to") LocalDate to,
                          Pageable pageable);

    /**
     * 가져오기 중복 판정. 날짜·제목·시각 두 개가 모두 같아야 같은 세션으로 보고 덮어쓰지 않는다 —
     * 대소문자를 무시하는 것은 표기가 흔들린 사본이 쌓이면 통계가 갈라지기 때문.
     * <p>
     * <b>키가 내보내기의 파일명 규칙과 짝이어야 한다.</b> {@code ExportFileNameResolver} 는 같은
     * 날 같은 제목을 {@code HHmm} 으로 가르고, 시작까지 같으면 {@code -2} 를 한 번 더 붙인다.
     * 판정이 그보다 좁으면 그렇게 갈라 낸 파일이 건너뜀으로 집계돼 백업을 되돌릴 때 한 건이
     * 조용히 빈다. 같은 ZIP 재업로드는 네 값이 전부 같으므로 이 키로도 그대로 걸린다.
     * <p>
     * 남는 창은 네 값이 전부 같은 쌍 하나뿐이다 — 같은 시간대를 두 번 앉는 형태라 만들 수 없다.
     */
    boolean existsByStudyDateAndTitleIgnoreCaseAndStartTimeAndEndTime(
            LocalDate studyDate, String title, LocalTime startTime, LocalTime endTime);

    /**
     * 내보내기가 전량을 훑는 통로. 오프셋 대신 마지막으로 읽은 식별자를 기준으로 다음 덩어리를
     * 가져온다 — 오프셋은 페이지마다 count 쿼리를 부르고, 훑는 도중 기록이 하나 늘면 그 뒤가
     * 통째로 한 칸씩 밀려 한 건이 ZIP 에서 빠진다.
     *
     * <p>정렬을 쿼리가 소유하므로 {@code Pageable} 이 아니라 {@code Limit} 을 받는다 —
     * {@code Pageable} 의 {@code Sort} 는 여기 박힌 {@code order by} 와 겹친다.
     */
    @Query("select l from StudyLog l join fetch l.category where l.id > :afterId order by l.id asc")
    List<StudyLog> findChunkAfterId(@Param("afterId") long afterId, Limit limit);

    /**
     * 입력 제안에 쓸 태그. 많이 쓴 것을 앞에 둬야 datalist 를 열자마자 보이는 몇 개가 실제로
     * 고를 것들이다 — 이름순이면 자주 쓰는 태그가 알파벳 뒤쪽에 묻힌다.
     *
     * <p>빈도가 같으면 이름으로 가른다. 동률의 순서를 정하지 않으면 DB 가 돌려주는 순서에 맡겨져
     * 같은 데이터에서도 화면마다 제안 차례가 달라진다.
     */
    @Query("select t from StudyLog l join l.tags t group by t order by count(t) desc, t asc")
    List<String> findDistinctTagsByUsage();

    /** CS 노트의 제목과 태그. 먼저 공부한 것이 앞에 와, 새 노트가 늘어도 메뉴의 기존 순서가 그대로다. */
    @Query("""
            select new com.minky.studylog.repository.projection.CsNoteTag(l.id, l.title, t)
            from StudyLog l join l.tags t
            where :noteTag member of l.tags
            order by l.studyDate asc, l.startTime asc, l.id asc
            """)
    List<CsNoteTag> findCsNoteTags(@Param("noteTag") String noteTag);

    @Query("""
            select new com.minky.studylog.repository.projection.CategoryCount(c.id, c.name, count(l))
            from StudyLog l join l.category c
            where c.nameKey <> :excludedKey
            group by c.id, c.name
            order by count(l) desc, c.name asc
            """)
    List<CategoryCount> findCategoryCountsExcept(@Param("excludedKey") String excludedKey);

    /**
     * 일별 합계. 히트맵과 주·월 추이가 모두 이 결과에서 파생되므로 날짜 단위까지만 DB 가 접는다 —
     * 주·월 버킷팅을 방언(`date_trunc`)에 맡기면 H2 와 PostgreSQL 을 매번 대조해야 한다.
     *
     * <p>{@code durationMinutes} 는 저장 시점 계산값이라 여기서 다시 재지 않는다.
     */
    @Query("""
            select new com.minky.studylog.repository.projection.DailyTotal(
                    l.studyDate, sum(l.durationMinutes))
            from StudyLog l
            where l.studyDate between :from and :to
            group by l.studyDate
            order by l.studyDate asc
            """)
    List<DailyTotal> findDailyTotals(@Param("from") LocalDate from, @Param("to") LocalDate to);

    /** 분야별 합계. 색 배정이 식별자 기준이라 이름과 함께 묶는다 — 표기가 같아도 다른 분야는 없다. */
    @Query("""
            select new com.minky.studylog.repository.projection.CategoryTotal(
                    c.id, c.name, sum(l.durationMinutes))
            from StudyLog l join l.category c
            group by c.id, c.name
            order by sum(l.durationMinutes) desc, c.name asc
            """)
    List<CategoryTotal> findCategoryTotals();

    /**
     * 시간대 분포의 재료. 시(hour) 추출은 방언마다 달라 자바에 두지만, 시각 단위 합계까지는
     * 표준 {@code group by} 로 접는다 — 접지 않으면 기록 수만큼의 행이 매 요청 앱으로 올라오고
     * 그 수는 매일 쓰는 도구에서 단조 증가한다. 접은 뒤 행 수는 실제로 쓰인 시각 수만큼이다.
     */
    @Query("""
            select new com.minky.studylog.repository.projection.StartTimeSlice(
                    l.startTime, sum(l.durationMinutes))
            from StudyLog l
            group by l.startTime
            """)
    List<StartTimeSlice> findStartTimeSlices();
}
