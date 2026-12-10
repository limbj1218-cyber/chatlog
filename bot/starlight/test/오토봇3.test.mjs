// StarLight(NeonJS) 오토봇3 시험 (2026-12-02) — 오토봇로더.test.mjs 와 같은 가짜 StarLight 로 틀·코어·본체를 진짜로 불러온다.
// 오토봇3 = 오토3·오토3프프 자동응답. 등록·삭제는 오토워커 조교방에서만.
// 사용 (저장소 맨 위에서): node bot/starlight/test/오토봇3.test.mjs
import fs from "fs";
import os from "os";
import path from "path";
import { pathToFileURL } from "url";

const SRC = "bot/starlight";
const KEY = "auto3";
const HERE = fs.mkdtempSync(path.join(os.tmpdir(), "starlight-auto3-"));
const PROJ = path.join(HERE, "proj");
fs.mkdirSync(path.join(PROJ, "data"), { recursive: true });
fs.writeFileSync(path.join(PROJ, "package.json"), '{"type":"module"}');
fs.copyFileSync(path.join(SRC, "오토봇3로더.js"), path.join(PROJ, "main.js"));
const BODY = fs.readFileSync(path.join(SRC, "오토봇3.js"), "utf8");
const DATA = fs.readFileSync("bot/오토봇3데이터.json", "utf8");
const CORE = fs.readFileSync(path.join(SRC, "오토봇3로더코어.js"), "utf8");

// 날짜를 넘겨 보려고 시계를 밀 수 있게 한다 (본체는 new Date() 로 지금 시각을 읽는다)
const RealDate = Date;
let shift = 0;
globalThis.Date = class extends RealDate {
    constructor(...a) { if (a.length === 0) super(RealDate.now() + shift); else super(...a); }
    static now() { return RealDate.now() + shift; }
};
const kstDate = (ms) => new RealDate(ms + 9 * 3600000).toISOString().substring(0, 10);

let ok = 0, bad = 0;
function t(n, c, i) { if (c) ok++; else { bad++; console.log("FAIL", n, i === undefined ? "" : JSON.stringify(i)); } }

// ── 가짜 StarLight ──
// 폰 Download 폴더 흉내 — /sdcard/ 로 시작하는 경로는 이 목록으로 본다 (sdcardBroken 이면 있는지 알 수 없음)
let sdcard = new Set(), sdcardBroken = false;
globalThis.FileStream = {
    exists: (p) => {
        if (String(p).indexOf("/sdcard/") === 0) { if (sdcardBroken) throw new Error("권한 없음"); return sdcard.has(String(p)); }
        return fs.existsSync(p);
    },
    read: (p) => (fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null),
    write: (p, d) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, String(d)); return String(d); },
    remove: (p) => { try { fs.unlinkSync(p); return true; } catch (e) { return false; } },
    createDir: (p) => { fs.mkdirSync(p, { recursive: true }); return true; }
};
const dirObj = (p) => ({ absolutePath: p });
globalThis.Projects = { getSelf: () => ({
    directory: dirObj(PROJ.replace(/\\/g, "/")),
    getDataDirectory: () => dirObj(path.join(PROJ, "data").replace(/\\/g, "/"))
}) };
let sent = [], compiled = 0, botSendFail = false;
globalThis.BotManager = { getCurrentBot: () => ({
    send: (r, m) => { if (botSendFail) return false; sent.push(r + "|" + m); return true; },
    compile: () => { compiled++; return true; }
}) };
globalThis.Chat = { findRoom: () => null };
const realSetTimeout = setTimeout;
globalThis.setTimeout = (fn) => realSetTimeout(fn, 0);
let ticks = [];
globalThis.setInterval = (fn) => { ticks = [fn]; return 0; };
const tick = () => ticks.forEach((f) => f());
let fetchLog = [];
// 가짜 깃헙 Contents API — 올린 파일을 모아 둔다
let gh = {}, puts = [], putFail = 0;
let kicks = 0, feedReads = 0;
const ART = (id, subject, menu, writer) => ({ id, subject, menu: menu || "자유게시판", menuId: 1, writer: writer || "철수", ts: 0 });
let feed = { updatedAt: "x", clubId: 31826646, cafeName: "오토워커3기", cafeUrl: "f-e/cafes/31826646", articles: [ART(5, "옛 글")] };
globalThis.fetch = async (url, opt) => {
    const u = decodeURIComponent(url.split("?")[0]);
    const R = (status, body) => ({ ok: status >= 200 && status < 300, status, text: async () => body });
    if (u.indexOf("https://api.github.com/repos/limbj1218-cyber/chatlog/contents/") === 0) {
        const p = u.substring("https://api.github.com/repos/limbj1218-cyber/chatlog/contents/".length);
        const auth = opt && opt.headers && opt.headers.Authorization;
        if (auth !== "Bearer ghp_TESTTOKEN1234567890abcd") return R(401, '{"message":"Bad credentials"}');
        if (!opt || !opt.method || opt.method === "GET") return gh[p] ? R(200, JSON.stringify({ sha: gh[p].sha })) : R(404, "{}");
        if (putFail > 0) { putFail--; return R(500, '{"message":"boom"}'); }
        const b = JSON.parse(opt.body);
        if (gh[p] && b.sha !== gh[p].sha) return R(409, '{"message":"sha"}');
        const text = Buffer.from(b.content, "base64").toString("utf8");
        gh[p] = { sha: "s" + puts.length, text };
        puts.push({ path: p, text, message: b.message });
        return R(gh[p] && b.sha ? 200 : 201, "{}");
    }
    // 카페 새 글 알림 (2026-12-06) — 감시 깨우기와 비공개 저장소의 목록
    if (u === "https://api.github.com/repos/limbj1218-cyber/chatlog/actions/workflows/cafe-watch.yml/dispatches") {
        if (opt.headers.Authorization !== "Bearer ghp_TESTTOKEN1234567890abcd") return R(401, "{}");
        kicks++; return R(204, "");
    }
    if (u === "https://api.github.com/repos/limbj1218-cyber/cafe-watch/contents/latest.json") {
        if (opt.headers.Authorization !== "Bearer ghp_TESTTOKEN1234567890abcd") return R(401, "{}");
        feedReads++; return R(200, JSON.stringify(feed));
    }
    fetchLog.push(u);
    if (u.endsWith("/bot/오토봇3데이터.json")) return R(200, DATA);
    if (u.endsWith("/bot/starlight/오토봇3로더코어.js")) return R(200, CORE);
    if (u.endsWith("/bot/starlight/오토봇3.js")) return R(200, BODY);
    return R(404, "");
};

let roomMedia = [], mediaFail = new Set(), mediaResult = null;
function room(name) {
    return { name, isGroupChat: () => true, send: (m) => { sent.push(name + "|" + m); return true; },
        sendMedia: (p) => { roomMedia.push(name + "|" + p); return Promise.resolve(mediaResult || { error: mediaFail.has(String(p)) ? "파일 없음" : null }); } };
}
// 닉네임 양식 안내(2026-12-03)는 양식에 안 맞는 이름(철수·영희…)이 오토3·오토3프프 에서 말할 때마다 나온다 —
// 다른 시험이 흔들리지 않게 say() 는 그 안내를 빼고 돌려주고, sayAll() 은 전부 돌려준다.
const NICK_MARK = "닉네임 양식 : ";
function sayAll(sender, msg, rname) {
    sent = [];
    main.onMessage({ room: room(rname), message: msg, sender: { name: sender, id: null } });
    return sent.join("\n");
}
function say(sender, msg, rname) {
    sayAll(sender, msg, rname);
    return sent.filter((s) => s.indexOf(NICK_MARK) === -1).join("\n");
}
const flush = () => new Promise((r) => realSetTimeout(r, 30));
const JO = "오토워커 조교방";

// ── 1. 설치 — 오토봇3 의 파일만 받는다 (오토봇 것과 안 섞임) ──
let main = await import(pathToFileURL(path.join(PROJ, "main.js")).href);
await flush();
t("코어 받음 (auto3_core.js)", fs.existsSync(path.join(PROJ, KEY + "_core.js")));
t("본체 받음 (auto3_body.js)", fs.existsSync(path.join(PROJ, KEY + "_body.js")));
t("오토봇3 파일만 받음", fetchLog.length > 0 && fetchLog.every((u) => u.indexOf("오토봇3") !== -1), fetchLog);
t("자동응답 데이터 캐시", fs.existsSync(path.join(PROJ, "data", "오토봇3캐시.json")));

let r = say("x", "/오토3로더", "오토3");
t("/오토3로더", r.indexOf("오토봇3 로더 상태") !== -1 && /본체: \d{4}-\d+\S* ✅/.test(r), r);
t("/오토 (오토봇 진단) 에는 답하지 않음", say("x", "/오토", "오토3") === "");
t("/오토로더·/오토업데이트 에도 무반응", say("후파", "/오토로더", "오토3") === "" && say("후파", "/오토업데이트", "오토3") === "");
r = say("x", "/오토3", "오토3");
t("/오토3 진단", r.indexOf("🤖 오토봇3 v12") !== -1 && r.indexOf("방 [오토3] 동작 중 ✅") !== -1, r);

// 기존 봇과 완전히 따로 — 이름이 같은 /내정보 는 오토봇3 방에서만
t("/내정보 (오토3·조교방)", say("x", "/내정보", "오토3").indexOf("오토봇3 로더") !== -1 && say("x", "/내정보", JO).indexOf("오토봇3 로더") !== -1);
t("/내정보 다른 방(오토2)은 무반응", say("x", "/내정보", "오토2") === "" && say("x", "/내정보", "아무방") === "");

// ── 2. 방 ──
for (const rn of ["오토3", "오토3프프", JO]) {
    t("채널톡 (" + rn + ")", say("철수", "채널톡", rn).indexOf("pf.kakao.com") !== -1);
}
for (const rn of ["오토2", "오토2프프", "공백기 근무표", "멱살반2", "아무방"]) {
    t("다른 방 무시 (" + rn + ")", say("철수", "채널톡", rn) === "");
}

// ── 3. 등록 — 오토워커 조교방에서만, 반응은 오토3·오토3프프 + 조교방 자신 (2026-12-09 사용자) ──
r = say("철수", "/등록_출석_밤 11시까지", JO);
t("조교방에서 등록", r.indexOf("등록했어요") !== -1, r);
t("오토3 에서 반응", say("영희", "출석", "오토3") === "오토3|밤 11시까지");
t("오토3프프 에서 반응", say("영희", "출석", "오토3프프") === "오토3프프|밤 11시까지");
t("조교방에서도 반응 (2026-12-09)", say("영희", "출석", JO) === JO + "|밤 11시까지");
t("오토2 에선 반응 안 함", say("영희", "출석", "오토2") === "");
t("오토3 에서 등록하면 무반응", say("철수", "/등록_장난_x", "오토3") === "" && say("영희", "장난", "오토3") === "");
t("오토3프프 에서 등록하면 무반응", say("철수", "/등록_장난_x", "오토3프프") === "" && say("영희", "장난", "오토3프프") === "");
t("오토3 에서 삭제하면 무반응", say("철수", "/삭제_출석", "오토3") === "" && say("영희", "출석", "오토3") === "오토3|밤 11시까지");
r = say("철수", "/프반_프반공지_프리미엄만", JO);
t("/프반_ 등록", r.indexOf("등록했어요") !== -1, r);
t("/프반_ 은 오토3프프만", say("영희", "프반공지", "오토3프프") === "오토3프프|프리미엄만" && say("영희", "프반공지", "오토3") === "");
t("/프반_ 도 조교방에선 반응 (오토3·오토3프프 구분 없이)", say("영희", "프반공지", JO) === JO + "|프리미엄만");
r = say("x", "/리스트", JO);
t("조교방 /리스트 는 방별로", r.indexOf("오토3사담방") !== -1 && r.indexOf("오토3프반") !== -1 && r.indexOf("출석") !== -1, r);
r = say("x", "/리스트", "오토3");
t("오토3 /리스트", r.indexOf("출석") !== -1 && r.indexOf("프반공지") === -1, r);
await flush();
t("data 폴더에 저장", fs.existsSync(path.join(PROJ, "data", "등록응답.json")) && fs.existsSync(path.join(PROJ, "data", "프반응답.json")));
r = say("철수", "/삭제_출석", JO);
t("조교방에서 삭제", r.indexOf("지웠어요") !== -1, r);
t("지운 뒤 무반응", say("영희", "출석", "오토3") === "" && say("영희", "출석", "오토3프프") === "" && say("영희", "출석", JO) === "");

// ── 4. 고정 사진·삭제내역·감지 ──
// 2026-12-03: 코드에 넣은 사진은 없다 — 시간표도 조교방에서 /사진 시간표 로 넣는다
const DL = "/sdcard/Download/";
roomMedia = [];
t("확장업데이트 는 무반응", say("철수", "확장업데이트", "오토3") === "" && roomMedia.length === 0, roomMedia);
t("시간표 는 등록 전엔 무반응", say("철수", "시간표", "오토3") === "" && roomMedia.length === 0, roomMedia);
sdcard = new Set([DL + "시간표.png"]);
r = say("철수", "/사진 시간표", JO);
t("/사진 시간표 → 등록", r.indexOf("사진 등록했어요") !== -1 && r.indexOf("시간표.png") !== -1, r);
for (const rn of ["오토3", "오토3프프"]) {
    roomMedia = [];
    say("철수", "시간표", rn);
    t("시간표 → png (" + rn + ")", roomMedia.join() === rn + "|" + DL + "시간표.png", roomMedia);
}
roomMedia = [];
say("철수", "시간표", JO);
t("시간표 는 조교방에서도 (2026-12-09)", roomMedia.join() === JO + "|/sdcard/Download/시간표.png", roomMedia);
sdcard = new Set([DL + "시간표.jpg"]);
roomMedia = [];
say("철수", "시간표", "오토3");
t("파일만 바꿔 넣어도 → jpg", roomMedia.join() === "오토3|" + DL + "시간표.jpg", roomMedia);
sdcard = new Set();
roomMedia = [];
r = say("철수", "시간표", "오토3");
t("시간표 파일 없으면 안내", r.indexOf("없어요") !== -1 && roomMedia.length === 0, r);
t("다른 봇 방 무반응", say("철수", "시간표", "오토2") === "");
// 있는지 알 수 없으면(폰 권한 등) jpg 부터 보내 보고 안 되면 png
sdcardBroken = true; mediaFail = new Set([DL + "시간표.jpg"]);
roomMedia = [];
say("철수", "시간표", "오토3");
await flush();
t("모르면 jpg 실패 → png", roomMedia.join() === "오토3|" + DL + "시간표.jpg,오토3|" + DL + "시간표.png", roomMedia);
sdcardBroken = false; mediaFail = new Set();
say("철수", "/사진삭제 시간표", JO);
roomMedia = [];
say("철수", "우수수강생", "오토3");
t("우수수강생 은 오토봇3 엔 없음", roomMedia.length === 0, roomMedia);
t("/삭제내역1·/삭제내역2 는 없앰", say("x", "/삭제내역1", JO) === "" && say("x", "/삭제내역2", JO) === "");
t("/삭제내역: 아직 없음", say("x", "/삭제내역", JO).indexOf("아직 지운 메시지가 없어요") !== -1);
t("/감지 (오토3)", say("x", "/감지", "오토3").indexOf("감지") !== -1);

// ── 5. 업데이트 ──
t("관리자 아니면 무시", say("철수", "/오토3업데이트", "오토3") === "");
say("후파", "/오토3업데이트", "오토3");
await flush(); await flush();
t("업데이트 답장에 /오토3 진단", sent.join("\n").indexOf("🤖 오토봇3 v") !== -1, sent);

// ── 6. 매일 대화 요약 (2026-12-03) ──
const today = kstDate(RealDate.now());
const yday = kstDate(RealDate.now() - 86400000);
r = say("x", "/요약", "오토3");
t("/요약 = 페이지 주소", r.indexOf("https://limbj1218-cyber.github.io/chatlog/rooms/" + encodeURIComponent("오토3") + "/") !== -1 &&
    r.indexOf("오전 9시·오후 3시") !== -1, r);
t("/요약 조교방에서도", say("x", "/요약", JO).indexOf("오토3사담방") !== -1);
t("/요약 다른 방 무반응", say("x", "/요약", "오토2") === "");
t("/요약올리기 관리자 아니면 무반응", say("철수", "/요약올리기", JO) === "");
r = say("후파", "/요약올리기", JO);
t("토큰 없으면 안내", r.indexOf("오토3토큰") !== -1 && puts.length === 0, r);
t("진단에 토큰 없음", say("x", "/오토3", "오토3").indexOf("토큰 없음") !== -1);

// 토큰 넣기 — 관리자만, 기록에 안 남는다
t("토큰: 관리자 아니면 무반응", say("철수", "/오토3토큰 ghp_TESTTOKEN1234567890abcd", JO) === "" &&
    !fs.existsSync(path.join(PROJ, "data", "요약토큰.txt")));
t("토큰: 모양이 아니면 거절", say("후파", "/오토3토큰 abc", JO).indexOf("모양") !== -1);
r = say("후파", "/오토3토큰 ghp_TESTTOKEN1234567890abcd", JO);
t("토큰 저장", r.indexOf("저장했어요") !== -1 && r.indexOf("ghp_") === -1 &&
    fs.readFileSync(path.join(PROJ, "data", "요약토큰.txt"), "utf8") === "ghp_TESTTOKEN1234567890abcd", r);
t("토큰 상태는 값 비공개", (r = say("후파", "/오토3토큰", JO)).indexOf("있음") !== -1 && r.indexOf("ghp_") === -1, r);
t("토큰 메시지는 삭제내역에 없음", say("x", "/삭제내역", JO).indexOf("ghp_") === -1);

// 오늘 대화를 지금 올리기
say("영희", "오늘 강의 몇 시예요?", "오토3");
say("철수", "밤 9시요\n줌 링크는 공지에", "오토3");
say("영희", "프반 이야기", "오토3프프");
say("영희", "내 토큰 ghp_ABCDEFGHIJKLMNOPQRSTUVWX 이거", "오토3");
say("오픈채팅봇", "봇이 하는 안내 말", "오토3");
say("오픈 채팅봇", "띄어 쓴 봇 안내", "오토3");
say("후파", "/요약올리기", JO);
await flush();
t("chats/오토3-오늘.txt 올림", puts.length === 1 && puts[0].path === "chats/오토3-" + today + ".txt", puts.map((p) => p.path));
const up = puts.length ? puts[0].text : "";
t("카톡 내보내기 꼴 + 한글 그대로", /\[영희\] \[오[전후] \d{1,2}:\d\d\] 오늘 강의 몇 시예요\?/.test(up) && up.indexOf("줌 링크는 공지에") !== -1, up);
t("명령(/…)은 빠짐", up.indexOf("/요약") === -1 && up.indexOf("/등록") === -1 && up.indexOf("/오토3") === -1, up);
t("오토3프프 대화는 안 모음", up.indexOf("프반 이야기") === -1);
t("토큰은 가림", up.indexOf("ghp_ABC") === -1 && up.indexOf("[비밀토큰]") !== -1);
t("오픈채팅봇 말은 빠짐", up.indexOf("봇이 하는 안내 말") === -1 && up.indexOf("띄어 쓴 봇 안내") === -1 && up.indexOf("오픈채팅봇") === -1, up);
t("올린 뒤 답장", sent.join("\n").indexOf("✅ 오토3사담방 오늘 대화") !== -1, sent);
t("진단: 마지막 올림", say("x", "/오토3", "오토3").indexOf("마지막 올림") !== -1);

// 9시·15시: 20분 전에 그때까지 대화를 올리고, 정리가 끝나면(올린 파일이 지워지면) 그 시각에 방에 알린다 (2026-12-03)
const kstAt = (dayOff, hhmm) => {
    const base = RealDate.now() + dayOff * 86400000;
    const ds = Math.floor((base + 9 * 3600000) / 86400000) * 86400000 - 9 * 3600000;
    const [h, m] = hhmm.split(":").map(Number);
    return ds + h * 3600000 + m * 60000;
};
const setNow = (ms) => { shift = ms - RealDate.now(); };
const d1 = kstDate(kstAt(1, "12:00")), d2 = kstDate(kstAt(2, "12:00"));
const NOTICE = /📝 대화 요약이 업데이트됐어요 \(\d+\/\d+ 오전 9시까지\)/;
const PAGE = "https://limbj1218-cyber.github.io/chatlog/rooms/" + encodeURIComponent("오토3") + "/";
t("시계가 켜져 있음", ticks.length === 1);

say("영희", "자기 전 마지막 말", "오토3");     // 올린 뒤에 더 한 말 → 다음 차례에 어제 것을 다시 올린다
setNow(kstAt(1, "07:00"));
say("영희", "새 날 첫 말", "오토3");
r = say("x", "/요약", "오토3");
await flush();
t("메시지·/요약 으로는 안 올림", puts.length === 1, puts.map((p) => p.path));
sent = []; tick(); await flush();
t("7시엔 시계가 아무것도 안 함", puts.length === 1 && sent.length === 0, sent);

setNow(kstAt(1, "08:41"));
sent = []; tick(); await flush(); await flush();
t("8:41 → 어제 것 + 오늘 지금까지 올림", puts.length === 3 &&
    puts.some((p) => p.path === "chats/오토3-" + today + ".txt" && p.text.indexOf("자기 전 마지막 말") !== -1) &&
    puts.some((p) => p.path === "chats/오토3-" + d1 + ".txt" && p.text.indexOf("새 날 첫 말") !== -1), puts.map((p) => p.path));
t("올리기만 하고 아직 안 알림", sent.length === 0, sent);
setNow(kstAt(1, "08:50"));
tick(); await flush();
t("8:50 에 다시 안 올림", puts.length === 3);
setNow(kstAt(1, "09:00"));
sent = []; tick(); await flush(); await flush();
t("9시인데 정리 전(파일이 남아 있음) → 기다림", sent.length === 0, sent);
delete gh["chats/오토3-" + today + ".txt"];
setNow(kstAt(1, "09:01"));
tick(); await flush(); await flush();
t("2분 안엔 다시 안 봄", sent.length === 0, sent);
delete gh["chats/오토3-" + d1 + ".txt"];
setNow(kstAt(1, "09:02"));
tick(); await flush(); await flush();
t("정리 끝 → 오토3 에 알림", sent.length === 1 && sent[0].indexOf("오토3|") === 0 && NOTICE.test(sent[0]) &&
    sent[0].indexOf(PAGE) !== -1 && sent[0].indexOf("정리 중이면") === -1, sent);
sent = [];
setNow(kstAt(1, "09:10")); tick(); await flush();
t("한 번만 알림", sent.length === 0, sent);
r = say("x", "/오토3", "오토3");
t("진단에 마지막 알림", /요약 알림 09:00·15:00 · 마지막 \d+\/\d+ 오전 9시 ✅/.test(r), r);

// 3시 — 그 사이 대화가 없었으면 올리지도 알리지도 않는다
setNow(kstAt(1, "14:41")); sent = []; tick(); await flush();
setNow(kstAt(1, "15:00")); tick(); await flush();
setNow(kstAt(1, "15:45")); tick(); await flush();
t("새 대화가 없으면 3시엔 조용히", puts.length === 3 && sent.length === 0, { puts: puts.length, sent });

// 다음 날 — 올리기에 실패하면 2분 뒤 다시, 이미 다 올린 전날은 다시 안 올린다
setNow(kstAt(2, "08:30"));
say("영희", "셋째 날", "오토3");
setNow(kstAt(2, "08:45"));
putFail = 1; sent = [];
tick(); await flush(); await flush();
t("실패하면 남겨 둠 (전날은 이미 올려서 안 올림)", puts.length === 3 &&
    (r = say("x", "/오토3", "오토3")).indexOf("⚠️ 요약: 올리기 실패") !== -1, r);
setNow(kstAt(2, "08:46")); tick(); await flush();
t("2분 안엔 다시 안 함", puts.length === 3);
setNow(kstAt(2, "08:48")); tick(); await flush(); await flush();
t("2분 뒤 다시 → 성공 (오늘 것만)", puts.length === 4 && puts[3].path === "chats/오토3-" + d2 + ".txt" &&
    puts[3].text.indexOf("셋째 날") !== -1 && puts[3].text.indexOf("새 날 첫 말") === -1, puts.map((p) => p.path));
t("성공 뒤 경고 없음", (r = say("x", "/오토3", "오토3")).indexOf("⚠️") === -1, r);
// 정리가 40분 안에 안 끝나면 그냥 알린다 (새로고침 안내를 붙여서)
setNow(kstAt(2, "09:00")); sent = []; tick(); await flush();
setNow(kstAt(2, "09:30")); tick(); await flush();
t("정리 전엔 안 알림", sent.filter((x) => x.indexOf("📝") !== -1).length === 0, sent);
setNow(kstAt(2, "09:40")); sent = []; tick(); await flush();
t("40분 지나면 그냥 알림", sent.length === 1 && NOTICE.test(sent[0]) && sent[0].indexOf("정리 중이면") !== -1, sent);

// 다시 불러와도 (업데이트·재시작) 그날 기록·알림 상태가 이어진다
await flush();
let saved = JSON.parse(fs.readFileSync(path.join(PROJ, "data", "일일기록.json"), "utf8"));
t("폰 파일에 오늘 기록·알림 상태", saved.days["오토3"].lines.some((l) => l.indexOf("셋째 날") !== -1) &&
    saved.notice["오토3"].sent === true && Object.keys(saved.pend).length === 0, saved.notice);

// ── 7. 삭제 감지 알림은 오토워커 조교방으로만 (2026-12-03) ──
r = say("x", "/오토3로더", "오토3");
t("로더 코어 core-1206", r.indexOf("core-1206") !== -1, r);
t("로더 안내에 깃헙이라는 말 없음", r.indexOf("깃헙") === -1 && say("x", "/오토3", "오토3").indexOf("깃헙") === -1, r);
globalThis.KakaoDB = { isConnected: true };
const jl = (a) => ({ size: () => a.length, get: (i) => a[i] });
const kroom = (name) => ({ name, customName: null, send: (m) => { sent.push(name + "|" + m); return true; },
    getMembers: () => jl([{ id: "1", name: "원래있던분", isMe: false }]) });
const kev = (fn, rn, e) => { sent = []; main[fn](Object.assign({ room: kroom(rn) }, e)); return sent.join("\n"); };
const KU = (id, name) => ({ id: String(id), name, isMe: false });
const KM = (id, name, text) => ({ senderId: String(id), sender: KU(id, name), text, type: "TEXT", isMine: false });
botSendFail = true;   // 먼저 말 걸기가 안 돼도 조교방에서 받은 마지막 메시지의 방으로 보낸다 (지운 방에는 안 보낸다)
r = kev("onKakaoMessageDeleted", "오토3", { message: KM(9, "영희", "대신 가는 말") });
t("봇 send 가 안 되면 조교방 마지막 메시지 방으로", r === JO + "|🗑️ [오토3사담방] 영희님이 메시지를 지웠어요\n대신 가는 말", r);
botSendFail = false;
t("/감지 에 받는 방", (r = say("x", "/감지", "오토3")).indexOf("삭제 알림 → 오토워커 조교방") !== -1 && r.indexOf("보냄 ✅") !== -1, r);
r = kev("onKakaoMessageDeleted", "오토3", { message: KM(9, "영희", "지운 말") });
t("오토3 삭제 → 조교방으로 (봇 send)", r === JO + "|🗑️ [오토3사담방] 영희님이 메시지를 지웠어요\n지운 말", r);
kev("onKakaoMessage", JO, { message: KM(5, "조교", "안녕") });     // 조교방 카톡 DB 방을 알게 된다
botSendFail = true;
r = kev("onKakaoMessageDeleted", "오토3프프", { message: KM(9, "영희", "프반에서 지움") });
t("오토3프프 삭제 → 조교방 (카톡 DB 방)", r === JO + "|🗑️ [오토3프반] 영희님이 메시지를 지웠어요\n프반에서 지움", r);
r = kev("onKakaoMessageDeleted", JO, { message: KM(5, "조교", "조교방 말") });
t("조교방에서 지운 건 안 알림", r === "", r);
for (const nm of ["[조교] 후파", "나물쓰 조교", "[스태프] 철수", "개발남 노씨", "개발남노씨", "유랑", "오픈채팅봇", "주원(마케터제이)", "주원 (마케터 제이)", "버터봇", "환타", "환타(오토워커)"]) {
    r = kev("onKakaoMessageDeleted", "오토3", { message: KM(31, nm, "지운 말") }) + kev("onKakaoMessageDeleted", "오토3프프", { message: KM(31, nm, "지운 말") });
    t("조교·스태프·개발남·유랑이 지운 건 안 알림: " + nm, r === "", r);
}
r = kev("onKakaoMessageDeleted", "오토3프프", { message: KM(32, "영희", "다시 지움") });
t("다른 사람은 그대로 알림", r === JO + "|🗑️ [오토3프반] 영희님이 메시지를 지웠어요\n다시 지움", r);
botSendFail = false;
t("입장 환영은 그 방에 그대로", kev("onKakaoMemberJoined", "오토3", { members: jl([KU(77, "새학생")]) }).indexOf("오토3|새학생님 어서오세요") === 0);
// 오픈프로필 안내 — 닉네임 양식 안내에서 빼는 사람과 같은 사람은 제외 (2026-12-05)
roomMedia = [];
r = kev("onKakaoMemberJoined", "오토3", { members: jl([Object.assign(KU(78, "오픈학생"), { profileType: 16 })]) });
t("오픈프로필 → 안내", r.indexOf("오픈학생님, 오픈프로필로 들어오셨어요") !== -1, r);
t("오픈프로필 → 안내 사진도", roomMedia.length === 1, roomMedia);
for (const nm of ["주원(마케터제이)", "주원 (마케터 제이)", "[조교] 후파", "유랑", "개발남 노씨", "[스태프] 철수", "오픈채팅봇", "버터봇", "환타", "환타(오토워커)"]) {
    r = kev("onKakaoMemberJoined", "오토3프프", { members: jl([Object.assign(KU(79, nm), { profileType: 16 })]) });
    t("오픈프로필이어도 닉네임 제외 사람은 안내 안 함: " + nm, r.indexOf("오픈프로필로 들어오셨어요") === -1 && roomMedia.length === 1, r);
}
roomMedia = [];   // 오픈학생 안내 사진은 여기까지
// 오픈프로필(16)인 사람이 말할 때마다 안내 (2026-12-07 사용자) — 오토3·오토3프프, 닉네임 제외 사람은 빼고
const KMP = (id, name, text, pt) => Object.assign(KM(id, name, text), { sender: Object.assign(KU(id, name), { profileType: pt }) });
const NAG = (rn, nm) => rn + "|⚠️ " + nm + "님, 지금 오픈프로필이에요. 카카오톡 기본 프로필로 바꿔 주세요 🙏";
r = kev("onKakaoMessage", "오토3", { message: KMP(80, "오픈철수", "안녕하세요", 16) });
t("오픈프로필이 말하면 안내", r === NAG("오토3", "오픈철수"), r);
const min1 = () => setNow(Date.now() + 61000);   // 한 사람에게 1분에 한 번까지 (2026-12-07)
t("1분 안에 또 말하면 안내 안 함 (봇끼리 주고받기 막기)", kev("onKakaoMessage", "오토3", { message: KMP(80, "오픈철수", "바로 또", 16) }) === "");
min1();
r = kev("onKakaoMessage", "오토3", { message: KMP(80, "오픈철수", "또 말함", 16) });
t("말할 때마다 또 안내", r === NAG("오토3", "오픈철수"), r);
t("안내 사진은 안 보냄", roomMedia.length === 0, roomMedia);
r = kev("onKakaoMessage", "오토3프프", { message: KMP(81, "오픈영희", "프반에서", 16) });
t("오토3프프 에서도", r === NAG("오토3프프", "오픈영희"), r);
r = kev("onKakaoMessage", "오토3", { message: KMP(80, "오픈철수", "바꿨어요", 1) });
t("기본 프로필로 바꾸면 안내 대신 감사 인사 (2026-12-08)", r === "오토3|오픈철수님 프로필이 정상적으로 변경되었습니다. 감사합니다.", r);
t("닉네임 프로필(2)도 안내 안 함", kev("onKakaoMessage", "오토3", { message: KMP(82, "닉프학생", "안녕", 2) }) === "");
t("프로필 모르면 안내 안 함", kev("onKakaoMessage", "오토3", { message: KM(83, "모름학생", "안녕") }) === "");
// 메시지에 프로필이 없으면 멤버 목록에서 찾는다
sent = [];
main.onKakaoMessage({ room: Object.assign(kroom("오토3"), { getMembers: () => jl([Object.assign(KU(84, "목록학생"), { profileType: 16 })]) }),
    message: KM(84, "목록학생", "안녕") });
t("멤버 목록의 프로필로도 안내", sent.join("\n") === NAG("오토3", "목록학생"), sent);
t("조교방에서는 안내 안 함", kev("onKakaoMessage", JO, { message: KMP(85, "조교방오픈", "안녕", 16) }) === "");
let kmpSkipId = 86;   // 사람마다 다른 id (같은 id 로 이름을 바꾸면 닉변 기록이 생긴다)
for (const nm of ["주원(마케터제이)", "[조교] 후파", "유랑", "개발남 노씨", "[스태프] 철수", "오픈채팅봇", "버터봇", "환타", "환타(오토워커)"]) {
    t("제외 사람은 안내 안 함: " + nm, kev("onKakaoMessage", "오토3", { message: KMP(kmpSkipId++, nm, "안녕", 16) }).indexOf("오픈프로필이에요") === -1);
}
r = say("x", "/감지", "오토3");
t("/감지 에 말할 때 안내 줄", r.indexOf("말할 때 오픈프로필 안내: 켜짐 (마지막: ") !== -1 && r.indexOf("오픈영희") === -1 && r.indexOf("목록학생") !== -1, r);
t("조교방 /감지 엔 그 줄 없음", say("x", "/감지", JO).indexOf("말할 때 오픈프로필") === -1);
say("후파", "/감지 프로필 끄기", "오토3");
t("프로필 끄면 말할 때 안내도 안 함", kev("onKakaoMessage", "오토3", { message: KMP(80, "오픈철수", "또", 16) }) === "");
t("/감지 에 꺼짐", say("x", "/감지", "오토3").indexOf("말할 때 오픈프로필 안내: 꺼짐") !== -1);
say("후파", "/감지 프로필 켜기", "오토3");
min1();
t("다시 켜면 안내", kev("onKakaoMessage", "오토3", { message: KMP(80, "오픈철수", "또", 16) }) === NAG("오토3", "오픈철수"));
// 봇이 보낸 말이 되돌아오면 그 사람은 봇 자신 — 다시 안내하지 않는다 (2026-12-07: /단속 뒤 계속 불렀다)
min1();
r = kev("onKakaoMessage", "오토3", { message: KMP(80, "오픈철수", "한 번 더", 16) });
t("봇 자신 막기: 먼저 사람에게 안내", r === NAG("오토3", "오픈철수"), r);
r = kev("onKakaoMessage", "오토3", { message: KMP(120, "봇계정", NAG("오토3", "오픈철수").slice("오토3|".length), 16) });
t("봇 자신 막기: 봇이 보낸 말이 되돌아오면 안내 안 함", r === "", r);
min1();
t("봇 자신 막기: 그 뒤로도 그 사람(봇)에겐 안내 안 함", kev("onKakaoMessage", "오토3", { message: KMP(120, "봇계정", "아무 말", 16) }) === "");
t("봇 자신 막기: 폰 파일에 남음", JSON.parse(fs.readFileSync(path.join(PROJ, "data", "auto3_kakao.json"), "utf8")).selfIds["120"] === "봇계정");
r = kev("onKakaoMessageDeleted", "오토2", { message: KM(9, "x", "남의 방") });
t("다른 봇 방 삭제는 무시", r === "", r);
say("후파", "/감지 삭제 끄기", "오토3");
t("오토3 에서 끄면 오토3 삭제는 안 알림", kev("onKakaoMessageDeleted", "오토3", { message: KM(9, "영희", "또 지움") }) === "");
t("오토3프프 는 그대로", kev("onKakaoMessageDeleted", "오토3프프", { message: KM(9, "영희", "또 지움") }).indexOf(JO + "|") === 0);
t("/감지 에 마지막 보냄", say("x", "/감지", JO).indexOf("보냄 ✅") !== -1);

// 조교방 /삭제내역 = 지운 메시지 모아 보기 (2026-12-04)
kev("onKakaoMessageDeleted", "오토3", { message: KM(40, "철수", "여러 줄\n둘째 줄") });   // 오토3 은 위에서 꺼 둠 → 안 모임
say("후파", "/감지 삭제 켜기", "오토3");
kev("onKakaoMessageDeleted", "오토3", { message: KM(40, "철수", "여러 줄\n둘째 줄") });
r = say("x", "/삭제내역", JO);
t("/삭제내역 → 최근 것부터", r.indexOf(JO + "|🗑️ 지운 메시지 (최근 6개 · 모두 6개)") === 0 &&
    r.indexOf("[오토3사담방] 철수\n └ 여러 줄\n    둘째 줄") !== -1 && r.indexOf("철수") < r.indexOf("또 지움") &&
    r.indexOf("또 지움") < r.indexOf("대신 가는 말") && r.indexOf("[오토3프반] 영희") !== -1, r);
t("/삭제내역: 끈 방·조교방·조교 등은 안 모임", r.indexOf("조교방 말") === -1 && r.indexOf("후파") === -1 && r.indexOf("노씨") === -1 && r.indexOf("남의 방") === -1, r);
r = say("x", "/삭제내역 2", JO);
t("/삭제내역 2 → 2개", r.indexOf("(최근 2개 · 모두 6개)") !== -1 && r.indexOf("대신 가는 말") === -1, r);
r = say("x", "/삭제내역 철수", JO);
t("/삭제내역 이름", r.indexOf("지운 메시지 · 철수 (최근 1개)") !== -1 && r.indexOf("영희") === -1, r);
t("/삭제내역 없는 이름", say("x", "/삭제내역 민수", JO).indexOf("민수」 님이 지운 메시지가 없어요") !== -1);
t("/삭제내역 은 조교방에서만", say("x", "/삭제내역", "오토3") === "" && say("x", "/삭제내역", "오토3프프") === "");
t("파일에 모아 둠", JSON.parse(fs.readFileSync(path.join(PROJ, "data", "auto3_kakao.json"), "utf8")).dels.length === 6);

// ── 8. 조교방에서 /사진 으로 사진 응답 넣기 (2026-12-03) ──
t("등록 전엔 무반응", say("영희", "공지사진", "오토3") === "" && roomMedia.length === 0);
t("/사진 = 빈 목록", say("철수", "/사진", JO).indexOf("등록된 사진이 없어요") !== -1);
sdcard = new Set();
r = say("철수", "/사진 공지사진", JO);
t("파일 없으면 등록 거절", r.indexOf("없어요") !== -1 && r.indexOf("등록했어요") === -1, r);
sdcard = new Set([DL + "공지사진.png"]);
r = say("철수", "/사진 공지사진", JO);
t("/사진 이름 → 등록", r.indexOf("사진 등록했어요") !== -1 && r.indexOf("공지사진.png") !== -1 && r.indexOf("오토3사담방·오토3프반") !== -1, r);
await flush();
t("data 폴더에 사진응답.json", fs.existsSync(path.join(PROJ, "data", "사진응답.json")));
for (const rn of ["오토3", "오토3프프"]) {
    roomMedia = [];
    say("영희", "공지사진", rn);
    t("공지사진 → png (" + rn + ")", roomMedia.join() === rn + "|" + DL + "공지사진.png", roomMedia);
}
roomMedia = [];
say("영희", "공지사진", JO);
t("공지사진 은 조교방에서도 (2026-12-09)", roomMedia.join() === JO + "|/sdcard/Download/공지사진.png", roomMedia);
for (const rn of ["오토2"]) {
    roomMedia = [];
    say("영희", "공지사진", rn);
    t("공지사진 은 " + rn + " 에선 무반응", roomMedia.length === 0, roomMedia);
}
t("이미 등록된 이름", say("철수", "/사진 공지사진", JO).indexOf("이미 사진으로") !== -1);
// 같은 이름으로 글과 사진을 둘 다 — 글 먼저, 사진을 이어서 (2026-12-11 사용자: 이지워커 설명+사진)
r = say("철수", "/등록_공지사진_글", JO);
t("사진 이름으로도 글 등록", r.indexOf("등록했어요") !== -1, r);
roomMedia = []; r = say("영희", "공지사진", "오토3");
t("같은 이름: 글 먼저 + 사진", r === "오토3|글" && roomMedia.join() === "오토3|" + DL + "공지사진.png", [r, roomMedia]);
say("철수", "/삭제_공지사진", JO);
roomMedia = []; r = say("영희", "공지사진", "오토3");
t("글을 지우면 사진만", r === "" && roomMedia.length === 1, [r, roomMedia]);
say("철수", "/등록_안내글_hello", JO);
sdcard = new Set([...sdcard, DL + "안내글.jpg"]);
r = say("철수", "/사진 안내글", JO);
t("글로 등록된 이름도 사진 등록 — 같이 보낸다고 안내", r.indexOf("사진 등록했어요") !== -1 && r.indexOf("글과 사진을 같이 보내요") !== -1, r);
for (const rn of ["오토3프프", JO]) {
    roomMedia = []; r = say("영희", "안내글", rn);
    t("글 + 사진 (" + rn + ")", r === rn + "|hello" && roomMedia.join() === rn + "|" + DL + "안내글.jpg", [r, roomMedia]);
}
say("철수", "/사진삭제 안내글", JO);
roomMedia = []; r = say("영희", "안내글", "오토3");
t("사진을 지우면 글만", r === "오토3|hello" && roomMedia.length === 0, [r, roomMedia]);
say("철수", "/삭제_안내글", JO);
t("고정 트리거 이름 거절", say("철수", "/사진 채널톡", JO).indexOf("고정 명령어") !== -1);
t("/ 로 시작하는 이름 거절", say("철수", "/사진 /abc", JO).indexOf("시작할 수 없어요") !== -1);
t("조교방 말고는 /사진 무반응", say("철수", "/사진 공지사진", "오토3") === "");

// 이름1·이름2·이름3… 은 묶어서 (번호가 끊기는 데까지, 확장자는 섞여도 된다)
sdcard = new Set([DL + "묶음1.jpg", DL + "묶음2.png", DL + "묶음3.JPG", DL + "묶음5.jpg", DL + "묶음.jpg"]);
r = say("철수", "/사진_묶음", JO);
t("묶음 등록 (3장)", r.indexOf("3장 묶어서") !== -1 && r.indexOf("묶음1.jpg, 묶음2.png, 묶음3.JPG") !== -1, r);
roomMedia = [];
say("영희", "묶음", "오토3프프");
say("영희", "묶음", "오토3프프");     // 보내는 중엔 또 안 보낸다
t("묶음 → 한 번에 3장", roomMedia.length === 1 &&
    roomMedia[0] === "오토3프프|" + DL + "묶음1.jpg," + DL + "묶음2.png," + DL + "묶음3.JPG", roomMedia);
await flush();
roomMedia = [];
say("영희", "묶음", "오토3프프");
t("다 보낸 뒤엔 다시 보낸다", roomMedia.length === 1, roomMedia);
await flush();
mediaResult = { failed: 1 };
say("영희", "묶음", "오토3");
await flush();
t("일부 실패 안내", sent.join("\n").indexOf("3장 중 1장을 못 보냈어요") !== -1, sent);
mediaResult = { error: "공유 실패" };
say("영희", "묶음", "오토3");
await flush();
t("전부 실패 안내", sent.join("\n").indexOf("묶음 사진을 못 보냈어요") !== -1, sent);
mediaResult = null;

r = say("x", "/리스트", "오토3");
t("오토3 /리스트 에 사진", r.indexOf("📷 사진 (2개)") !== -1 && r.indexOf("공지사진") !== -1, r);
r = say("x", "/리스트", JO);
t("조교방 /리스트 에 사진", r.indexOf("📷 사진") !== -1 && r.indexOf("묶음") !== -1, r);
r = say("x", "/사진", JO);
t("/사진 목록", r.indexOf("사진 응답 (2개") !== -1 && r.indexOf("공지사진 → ⚠️ 지금 폰에 사진이 없어요") !== -1 && r.indexOf("묶음 → 묶음1.jpg") !== -1, r);

r = say("철수", "/사진삭제 공지사진", JO);
t("/사진삭제", r.indexOf("지웠어요") !== -1 && r.indexOf("1개 남음") !== -1, r);
roomMedia = [];
t("지운 뒤 무반응", say("영희", "공지사진", "오토3") === "" && roomMedia.length === 0, roomMedia);
r = say("철수", "/삭제_묶음", JO);
t("/삭제_ 로도 사진을 지운다", r.indexOf("사진 응답을 지웠어요") !== -1, r);

// 폰에 있는지 알 수 없으면 등록은 받고, 보낼 때 jpg·png… 차례로
sdcardBroken = true;
r = say("철수", "/사진 모름", JO);
t("있는지 모르면 등록은 받는다", r.indexOf("등록했어요") !== -1 && r.indexOf("확인을 못 했어요") !== -1, r);
roomMedia = [];
say("영희", "모름", "오토3");
t("모르면 jpg 부터", roomMedia.join() === "오토3|" + DL + "모름.jpg", roomMedia);
sdcardBroken = false;
say("철수", "/사진삭제 모름", JO);
await flush();
t("파일에서도 지워짐", fs.readFileSync(path.join(PROJ, "data", "사진응답.json"), "utf8") === "{}");

// ── 9. 설명서 사진 — 조교방에서만 (2026-12-03) ──
// "메뉴얼"·"매뉴얼" (슬래시 없이) → 조교방에서만 폰의 사진
sdcard = new Set([DL + "메뉴얼.jpg", DL + "매뉴얼.png"]);
roomMedia = [];
say("철수", "메뉴얼", JO);
t("메뉴얼 → 사진 (조교방)", roomMedia.join() === JO + "|" + DL + "메뉴얼.jpg", roomMedia);
roomMedia = [];
say("철수", "매뉴얼", JO);
t("매뉴얼 → 사진 (조교방)", roomMedia.join() === JO + "|" + DL + "매뉴얼.png", roomMedia);
roomMedia = [];
say("철수", "/메뉴얼", JO); say("철수", "/매뉴얼", JO);
t("/ 붙여도 사진 (조교방)", roomMedia.join() === JO + "|" + DL + "메뉴얼.jpg," + JO + "|" + DL + "매뉴얼.png", roomMedia);
roomMedia = [];
for (const rn of ["오토3", "오토3프프"]) for (const w of ["메뉴얼", "매뉴얼", "/메뉴얼", "/매뉴얼"]) say("철수", w, rn);
t("메뉴얼 사진은 오토3·오토3프프 에선 무반응", roomMedia.length === 0, roomMedia);
t("메뉴얼 은 등록 거절", say("철수", "/사진 메뉴얼", JO).indexOf("고정 명령어") !== -1 &&
    say("철수", "/등록_매뉴얼_x", JO).indexOf("고정 명령어") !== -1);
sdcard = new Set();

// ── 10. 닉네임 양식 안내 — 오토3·오토3프프, 양식에 안 맞으면 말할 때마다 (2026-12-03) ──
for (const rn of ["오토3", "오토3프프"]) {
    min1();
    r = sayAll("철수", "안녕하세요", rn);
    t("양식 아님 → 안내 (" + rn + ")", r === rn + "|⚠️ 철수님, 닉네임을 양식에 맞게 바꿔 주세요.\n닉네임 양식 : 임@진(후파)\n· 본명 가운데 글자를 @ 로\n· ( ) 안에는 디하클 닉네임", r);
    t("1분 안에 또 말하면 안내 안 함 (" + rn + ")", sayAll("철수", "바로 또", rn).indexOf(NICK_MARK) === -1);
    min1();
    t("또 말해도 또 안내 (" + rn + ")", sayAll("철수", "또 왔어요", rn).indexOf(NICK_MARK) !== -1);
}
min1();
r = sayAll("철수", "채널톡", "오토3");
t("안내 + 원래 응답도", r.indexOf(NICK_MARK) !== -1 && r.indexOf("pf.kakao.com") !== -1 && r.indexOf(NICK_MARK) < r.indexOf("pf.kakao.com"), r);
for (const nm of ["임@진(후파)", "임@진 (후파)", "남궁@진(디하클)", "김@(나무)", "임＠진（후파）", "Kim@Lee(hoopa)", "임@진(후 파)"]) {
    t("양식 맞음 → 무안내: " + nm, sayAll(nm, "안녕", "오토3") === "", sent);
}
for (const nm of ["임병진", "임@진", "임진(후파)", "@진(후파)", "임@진()", "임@진(후파) 1기", "후파", "임 @진(후파)"]) {
    t("양식 아님 → 안내: " + nm, sayAll(nm, "안녕", "오토3").indexOf(NICK_MARK) !== -1, sent);
}
t("[조교] 는 안내 안 함", sayAll("[조교] 후파", "안녕", "오토3") === "" && sayAll("나물쓰[조교]", "안녕", "오토3프프") === "");
for (const nm of ["유랑", "개발남 노씨", "개발남노씨", "개발남  노씨", "[스태프] 철수", "스태프영희", "오토워커 스태프", "[조 교] 후파", "오픈채팅봇", "주원(마케터제이)", "주원 (마케터 제이)", "버터봇", "환타", "환타(오토워커)"]) {
    t("빼 주는 사람: " + nm, sayAll(nm, "안녕", "오토3") === "" && sayAll(nm, "안녕", "오토3프프") === "", sent);
}
t("조교방에선 안내 안 함", sayAll("철수", "안녕", JO) === "");
t("다른 방(오토2)도 무반응", sayAll("철수", "안녕", "오토2") === "");
t("바꾼 뒤엔 안내 안 함", sayAll("임@수(철수)", "바꿨어요", "오토3") === "");

// ── 11. 조교방의 /닉변감지 는 사담방(오토3) 기록을 보여준다 (2026-12-06 사용자: 조교방은 관리 안 해도 된다) ──
kev("onKakaoMessage", "오토3", { message: KM(61, "닉전사담", "안녕") });
kev("onKakaoMessage", "오토3", { message: KM(61, "닉후사담", "바꿨어요") });
kev("onKakaoMessage", JO, { message: KM(62, "닉전조교", "안녕") });
kev("onKakaoMessage", JO, { message: KM(62, "닉후조교", "바꿨어요") });
r = say("x", "/닉변감지", JO);
t("조교방 /닉변감지 → 사담방 기록", r.indexOf("🕵️ 닉변 감지 [오토3사담방]") !== -1 && r.indexOf("닉전사담 → 닉후사담") !== -1, r);
t("조교방 자기 닉변은 안 보임", r.indexOf("닉전조교") === -1, r);
r = say("x", "/닉변감지", "오토3");
t("사담방 /닉변감지 는 그대로 (방 이름 안 붙음)", r.indexOf("닉전사담 → 닉후사담") !== -1 && r.indexOf("[오토3사담방]") === -1, r);
// 날짜별로 묶는다 (2026-12-06 사용자) — 오늘 바꾼 것은 오늘 날짜 아래, 이틀 전에 바꾼 것은 그 날짜 아래
const dayLabel = (ms) => { const d = new RealDate(ms + 9 * 3600000); return (d.getUTCMonth() + 1) + "/" + d.getUTCDate() + " (" + "일월화수목금토"[d.getUTCDay()] + ")"; };
const sh0 = shift, nowMs = Date.now(), dToday = dayLabel(nowMs), ago2 = dayLabel(nowMs - 2 * 86400000);
shift = sh0 - 2 * 86400000;
kev("onKakaoMessage", "오토3", { message: KM(63, "옛날이름", "안녕") });
kev("onKakaoMessage", "오토3", { message: KM(63, "그저께이름", "바꿈") });
kev("onKakaoMessage", "오토3", { message: KM(63, "그저께이름2", "또 바꿈") });
shift = sh0;
kev("onKakaoMessage", "오토3", { message: KM(63, "오늘이름", "오늘 또") });
r = say("x", "/닉변감지", JO);
t("날짜 머리글 (오늘·그저께)", r.indexOf("📅 " + dToday) !== -1 && r.indexOf("📅 " + ago2) !== -1, r);
t("오늘 날짜가 위", r.indexOf("📅 " + dToday) < r.indexOf("📅 " + ago2), r);
t("같은 날 여러 번은 한 줄로", r.indexOf("• 옛날이름 → 그저께이름 → 그저께이름2") !== -1, r);
t("오늘 바꾼 것은 오늘 아래", r.indexOf("• 그저께이름2 → 오늘이름") > r.indexOf("📅 " + dToday) && r.indexOf("• 그저께이름2 → 오늘이름") < r.indexOf("📅 " + ago2), r);
t("사람 수는 사람 기준 (2명)", r.indexOf("닉변 감지 [오토3사담방] (2명)") !== -1, r);
r = say("x", "/닉변감지", "오토3프프");
t("프반 /닉변감지 는 프반 기록", r.indexOf("닉전사담") === -1 && r.indexOf("[오토3사담방]") === -1, r);

// ── 12. 카페 새 글 알림 — 새 카페(31826646) 글을 오토3·오토3프프 에 (2026-12-06) ──
say("후파", "/감지 정각 끄기", "오토3"); say("후파", "/감지 정각 끄기", "오토3프프");   // 정각 호출(13.)이 카페 시험에 끼지 않게
const cafeStep = async () => {      // 감시 깨우기 → 40초 넘게 지나 목록 읽기
    setNow(Date.now() + 4 * 60000); tick(); await flush();
    setNow(Date.now() + 60000); tick(); await flush(); await flush();
};
sent = [];
await cafeStep();
t("감시를 깨우고 목록을 읽음", kicks > 0 && feedReads > 0, { kicks, feedReads });
t("처음엔 기준만 잡고 알리지 않음", sent.length === 0, sent);
feed.articles.unshift(ART(6, "3기 공지입니다", "공지", "매니저"));
sent = [];
await cafeStep();
const CAFE1 = "📢 오토워커3기 카페 새글\n\n[공지] 3기 공지입니다\n✍️ 매니저\nhttps://cafe.naver.com/f-e/cafes/31826646/articles/6";
t("새 글 → 오토3 에", sent.indexOf("오토3|" + CAFE1) !== -1, sent);
t("새 글 → 오토3프프 에", sent.indexOf("오토3프프|" + CAFE1) !== -1, sent);
t("새 글 → 조교방에도", sent.indexOf(JO + "|" + CAFE1) !== -1, sent);
t("다른 방엔 안 보냄 (세 방만)", sent.length === 3, sent);
sent = [];
await cafeStep();
t("같은 글은 다시 안 보냄", sent.length === 0, sent);
feed.articles.unshift(ART(9, "셋째"), ART(8, "둘째"), ART(7, "첫째"));
sent = [];
await cafeStep();
r = sent.find((x) => x.indexOf("오토3|") === 0) || "";
t("여러 건은 한 번에 (3건, 오래된 글부터)", r.indexOf("📢 오토워커3기 카페 새글 3건") !== -1 && r.indexOf("첫째") < r.indexOf("둘째") && r.indexOf("둘째") < r.indexOf("셋째") && sent.length === 3, sent);
botSendFail = true;
feed.articles.unshift(ART(10, "못 보낸 글"));
say("영희", "안녕", "오토3"); say("영희", "안녕", "오토3프프"); say("영희", "안녕", JO);   // 그 방에서 받은 마지막 메시지로 대신 보낼 길
sent = [];
await cafeStep();
t("먼저 말 걸기가 안 돼도 그 방 마지막 메시지로 보냄", sent.filter((x) => x.indexOf("못 보낸 글") !== -1).length === 3, sent);
botSendFail = false;
r = say("x", "/카페", JO);
t("/카페 상태", r.indexOf("📰 카페 새글 알림 (오토워커3기)") !== -1 && r.indexOf("켜짐 ✅") !== -1 && r.indexOf("오토3사담방 · 오토3프반 · 오토워커 조교방") !== -1 && r.indexOf("⚠️") === -1, r);
t("/카페 에 깃헙이라는 말 없음", r.indexOf("깃헙") === -1, r);
t("/카페 는 조교방에서만 (오토3·오토3프프 무반응)", say("x", "/카페", "오토3") === "" && say("x", "/카페", "오토3프프") === "");
const feedOld = feed;
feed = { updatedAt: "y", clubId: 31766195, cafeName: "예전카페", articles: [ART(99999, "예전 카페 글")] };
sent = [];
await cafeStep();
t("다른 카페 목록이면 안 보냄", sent.length === 0, sent);
t("/카페 에 기다리는 중 안내", say("x", "/카페", JO).indexOf("아직 다른 카페 목록이에요") !== -1);
feed = feedOld;
await cafeStep();
t("다시 새 카페 목록이면 경고 사라짐", say("x", "/카페", JO).indexOf("⚠️") === -1);
t("기준 글번호는 폰 파일에", JSON.parse(fs.readFileSync(path.join(PROJ, "data", "카페상태.json"), "utf8")).lastId === 10);

// ── 13. 정각 호출 — 오픈프로필(16)·닉네임 양식 안 맞는 사람을 9·13·18·22시 정각에 부른다 (2026-12-07) ──
say("후파", "/감지 정각 켜기", "오토3"); say("후파", "/감지 정각 켜기", "오토3프프");
const KMEM = (id, name, pt, extra) => Object.assign(KU(id, name), { profileType: pt }, extra || {});
const HR = (rn, list) => Object.assign(kroom(rn), { getMembers: () => jl(list) });
const hourRoom3 = HR("오토3", [KMEM(90, "김@수(철수)", 16), KMEM(91, "영희", 1), KMEM(92, "박@지", 16), KMEM(93, "[조교] 후파", 16),
    KMEM(94, "주원(마케터제이)", 1), KMEM(95, "이@현(디하)", 2), KMEM(96, "오토봇", 16, { isMe: true }), KMEM(97, "개발남 노씨", 16), KMEM(101, "버터봇", 16)]);
const hourRoomP = HR("오토3프프", [KMEM(98, "영희프", 1), KMEM(99, "최@민(민)", 1)]);
const hourRoomJ = HR(JO, [KMEM(100, "조교방사람", 16)]);
main.onKakaoMessage({ room: hourRoom3, message: KMP(95, "이@현(디하)", "안녕", 2) });
main.onKakaoMessage({ room: hourRoomP, message: KMP(99, "최@민(민)", "안녕", 1) });
main.onKakaoMessage({ room: hourRoomJ, message: KMP(100, "조교방사람", "안녕", 16) });
const hourAt = async (day, hm) => { setNow(kstAt(day, hm)); sent = []; tick(); await flush(); await flush(); return sent.filter((x) => x.indexOf("운영방침상") !== -1); };
const GUIDE = "\n닉네임 양식 : 임@진(후파)\n· 본명 가운데 글자를 @ 로\n· ( ) 안에는 디하클 닉네임";
const KICK = "\n⚠️ 운영방침상 바꾸지 않으시면 부득이하게 나갔다가 다시 들어오셔야 할 수 있어요.";   // 운영방침 안내 (2026-12-07)
// "대화명님, " 으로 시작 (봇은 진짜 멘션을 못 보낸다), 한 사람은 한 통만 — 둘 다 안 맞으면 한 통에 둘 다 (2026-12-07 사용자)
const P3 = ["오토3|김@수(철수)님, 오픈프로필이에요. 카카오톡 기본 프로필로 바꿔 주세요 🙏" + KICK,
    "오토3|영희님, 닉네임을 양식에 맞게 바꿔 주세요 🙏" + KICK + GUIDE,
    "오토3|박@지님, 오픈프로필이에요. 카카오톡 기본 프로필로 바꾸고, 닉네임도 양식에 맞게 바꿔 주세요 🙏" + KICK + GUIDE];
const PP = ["오토3프프|영희프님, 닉네임을 양식에 맞게 바꿔 주세요 🙏" + KICK + GUIDE];
const only = (r, rn) => r.filter((x) => x.indexOf(rn + "|") === 0);
r = await hourAt(10, "08:59");
t("정각 호출: 9시 전엔 안 부름", r.length === 0, r);
r = await hourAt(10, "13:00");
t("정각 호출: 오토3 — 한 사람씩 차례로, 한 사람에 한 통", JSON.stringify(only(r, "오토3")) === JSON.stringify(P3), r);
t("정각 호출: 오토3프프 — 한 사람", JSON.stringify(only(r, "오토3프프")) === JSON.stringify(PP), r);
t("정각 호출: 모두 \"대화명님, \" 으로 시작 · @ 없음 · 머리글 없음", sent.length === 4 && sent.every((x) => /^[^|]+\|[^@|][^|]*님, /.test(x)), sent);
t("정각 호출: 조교방은 안 부름", only(r, JO).length === 0, r);
t("정각 호출: 제외 사람·봇 자신·양식 맞는 사람은 안 부름", !/\|(\[조교\]|주원|개발남|버터봇|오토봇|이@현|최@민)/.test(r.join("\n")), r);
t("정각 호출: 같은 시각엔 한 번만", (await hourAt(10, "13:05")).length === 0);
t("정각 호출: 9·13·18·22시 말고는 안 부름 (오전 11시)", (await hourAt(10, "11:00")).length === 0);
t("정각 호출: 정각에서 10분 넘게 늦으면 건너뜀", (await hourAt(10, "18:10")).length === 0);
t("정각 호출: 오후 2시엔 안 부름", (await hourAt(10, "14:00")).length === 0);
t("정각 호출: 저녁 6시 (다음 날)", (await hourAt(11, "18:00")).length === 4);
t("정각 호출: 밤 10시까지", (await hourAt(10, "22:00")).length === 4);
t("정각 호출: 밤 11시엔 안 부름", (await hourAt(10, "23:00")).length === 0);
r = say("x", "/감지", "오토3");
t("정각 호출: /감지 에 마지막", r.indexOf("정각 호출 (9·13·18·22시): 켜짐 (마지막: ") !== -1 && r.indexOf("오픈프로필 2명 · 닉네임 2명 부름 ✅") !== -1, r);
say("후파", "/감지 정각 끄기", "오토3");
r = await hourAt(11, "09:00");
t("정각 호출: 끄면 그 방만 안 부름", r.length === 1 && r[0].indexOf("오토3프프|") === 0, r);
t("정각 호출: /감지 에 꺼짐", say("x", "/감지", "오토3").indexOf("정각 호출 (9·13·18·22시): 꺼짐") !== -1);
say("후파", "/감지 정각 켜기", "오토3");
t("정각 호출: 보낸 시각은 폰 파일에", JSON.parse(fs.readFileSync(path.join(PROJ, "data", "auto3_kakao.json"), "utf8")).hourNag["오토3프프"] !== undefined);
// 조교방 /단속 → 지금 바로 (시간대·정각 끄기 상관없이), 한 사람씩
setNow(kstAt(11, "23:30"));
say("후파", "/감지 정각 끄기", "오토3");
sent = [];
r = sayAll("x", "/단속", JO);
await flush(); await flush();
t("/단속: 조교방에 방마다 닉네임 양식·프로필 명단", r.indexOf(JO + "|📣 단속 — 한 명씩 차례로 불러요\n\n" +
    "[오토3사담방] 3명\n✏️ 닉네임 양식 2명\n· 영희\n· 박@지\n🪪 프로필 (오픈프로필) 2명\n· 김@수(철수)\n· 박@지\n\n" +
    "[오토3프반] 1명\n✏️ 닉네임 양식 1명\n· 영희프\n🪪 프로필 (오픈프로필) 없음") !== -1, r);
t("/단속: 오토3·오토3프프 에서 한 사람씩", JSON.stringify(only(sent, "오토3")) === JSON.stringify(P3) && JSON.stringify(only(sent, "오토3프프")) === JSON.stringify(PP), sent);
t("/단속: 1분에 한 번", sayAll("x", "/단속", JO).indexOf("1분 뒤에") !== -1);
t("/단속: 오토3 에서 치면 무반응", say("x", "/단속", "오토3").indexOf("단속") === -1);
say("후파", "/감지 정각 켜기", "오토3");
// /단속 한 그 시간엔 정각 호출이 또 부르지 않는다 (2026-12-07 사용자: 한 번만)
setNow(kstAt(12, "13:05"));
sent = [];
sayAll("x", "/단속", JO);
await flush(); await flush();
t("/단속 → 부름 (한 사람에 한 통)", only(sent, "오토3").length === 3, sent);
t("/단속 한 시간엔 정각 호출 안 함", (await hourAt(12, "13:08")).length === 0);
t("다음 정각엔 다시 부름", (await hourAt(12, "18:00")).length === 4);
const selfRoom = HR("오토3", [KMEM(120, "봇계정", 16), KMEM(91, "영희", 1), KMEM(91, "영희", 1), KMEM(91, "영희 바뀜", 1)]);   // 같은 사람이 목록에 여러 번
main.onKakaoMessage({ room: selfRoom, message: KMP(91, "영희", "안녕", 1) });
r = await hourAt(12, "22:00");
t("정각 호출: 봇 자신은 안 부름 · 같은 사람은 한 번만", only(r, "오토3").length === 1 && r.join("\n").indexOf("봇계정님") === -1, r);

// ── 14. 규정대로 바꾸면 감사 인사 — 말할 때·1분마다 멤버 목록 (2026-12-08 사용자) ──
{
    const THN = (nm) => nm + "님 닉네임이 정상적으로 변경되었습니다. 감사합니다.";
    const THP = (nm) => nm + "님 프로필이 정상적으로 변경되었습니다. 감사합니다.";
    let fixList = [], reads = 0, slowMs = 0;
    const fixRoom = Object.assign(kroom("오토3"), { getMembers: () => { reads++; if (slowMs) setNow(Date.now() + slowMs); return jl(fixList); } });
    const talk = (id, nm, pt, text) => { sent = []; main.onKakaoMessage({ room: fixRoom, message: KMP(id, nm, text || "안녕", pt) }); return sent.join("\n"); };
    const has = (x, y) => x.indexOf(y) !== -1;
    const tick1 = async () => { min1(); sent = []; tick(); await flush(); return sent.join("\n"); };
    setNow(kstAt(13, "10:00"));
    fixList = [KMEM(140, "김@희(희)", 1)];
    t("감사 인사: 원래 맞던 사람에겐 없음", !has(talk(140, "김@희(희)", 1), "감사합니다"));
    // 말할 때 — 둘 다 안 맞던 사람이 둘 다 바꾸고 말하면 한 통에 두 줄 (이름은 바꾼 뒤 대화명)
    talk(141, "철수", 16); min1();
    r = talk(141, "김@수(철수)", 1, "바꿨어요");
    t("감사 인사: 말할 때 — 둘 다 바꾸면 한 통에 두 줄", has(r, "오토3|" + THN("김@수(철수)") + "\n" + THP("김@수(철수)")), r);
    min1();
    t("감사 인사: 한 번만", !has(talk(141, "김@수(철수)", 1, "또"), "감사합니다"));
    // 닉네임만 먼저, 프로필은 나중에 — 따로 한 번씩
    talk(142, "민수", 16); min1();
    r = talk(142, "이@수(민수)", 16, "닉네임만");
    t("감사 인사: 닉네임만 바꾸면 닉네임만", has(r, "오토3|" + THN("이@수(민수)")) && !has(r, "프로필이 정상"), r);
    min1();
    r = talk(142, "이@수(민수)", 1, "프로필도");
    t("감사 인사: 프로필은 나중에 따로", has(r, "오토3|" + THP("이@수(민수)")) && !has(r, "닉네임이 정상"), r);
    // 다시 어기면 다시 기다렸다가 또 인사
    min1(); talk(141, "철수", 1, "이름 되돌림"); min1();
    r = talk(141, "김@수(철수)", 1, "다시 바꿈");
    t("감사 인사: 다시 어겼다 고치면 또 인사 (닉네임만)", has(r, "오토3|" + THN("김@수(철수)")) && !has(r, "프로필이 정상"), r);
    // 1분마다 멤버 목록 — 말하지 않아도. 나간 사람은 지운다
    fixList = [KMEM(143, "영수", 16), KMEM(144, "나감", 16)];
    talk(143, "영수", 16); talk(144, "나감", 16);
    fixList = [KMEM(143, "박@수(영수)", 1)];
    r = await tick1();
    t("감사 인사: 1분마다 멤버 목록에서 바뀐 걸 보고", r === "오토3|" + THN("박@수(영수)") + "\n" + THP("박@수(영수)"), r);
    r = await tick1();
    t("감사 인사: 목록에서도 한 번만", r === "", r);
    r = say("x", "/감지", "오토3");
    t("감사 인사: /감지 줄 (나간 사람은 빠짐)", has(r, "바꾸면 감사 인사: 기다리는 사람 0명 · 1분마다 확인 (마지막 확인: ") && has(r, "마지막 인사: ") && has(r, "박@수(영수)"), r);
    reads = 0; await tick1();
    t("감사 인사: 기다리는 사람이 없으면 목록을 안 읽음", reads === 0, reads);
    // 정각 호출로 부른 사람도 (멤버 목록에서 적어 둔다)
    fixList = [KMEM(147, "정각학생", 16)];
    setNow(kstAt(14, "13:00")); sent = []; tick(); await flush(); await flush();
    t("감사 인사: 정각 호출", has(sent.join("\n"), "오토3|정각학생님, "), sent);
    fixList = [KMEM(147, "최@생(정각)", 1)];
    r = await tick1();
    t("감사 인사: 정각 호출로 부른 사람이 바꾸면", r === "오토3|" + THN("최@생(정각)") + "\n" + THP("최@생(정각)"), r);
    // 제외 사람은 기다리지 않는다
    fixList = [KMEM(148, "[조교] 후파", 16)];
    talk(148, "[조교] 후파", 16);
    t("감사 인사: 제외 사람은 안 기다림", has(say("x", "/감지", "오토3"), "기다리는 사람 0명"));
    // 목록 읽기가 1초 넘게 걸리면 5분마다로
    fixList = [KMEM(149, "느림", 16)];
    talk(149, "느림", 16);
    slowMs = 1500; reads = 0; await tick1(); slowMs = 0;
    t("감사 인사: 느리면 5분마다", reads === 1 && has(say("x", "/감지", "오토3"), "5분 (목록 읽기가 느려서)마다 확인"), reads);
    reads = 0; await tick1();
    t("감사 인사: 느린 동안 1분 뒤엔 안 읽음", reads === 0, reads);
    setNow(Date.now() + 5 * 60000); reads = 0; sent = []; tick(); await flush();
    t("감사 인사: 5분 뒤 다시 읽고, 빠르면 1분마다로", reads === 1 && has(say("x", "/감지", "오토3"), "기다리는 사람 1명 · 1분마다 확인"), reads);
    t("감사 인사: 기다리는 사람은 폰 파일에", JSON.parse(fs.readFileSync(path.join(PROJ, "data", "auto3_kakao.json"), "utf8")).fixWait["오토3"]["149"].open === true);
}

// ── 15. 점메추·저메추 — 오토봇3 의 모든 방, 메뉴 3개 (2026-12-09 사용자) ──
for (const rn of ["오토3", "오토3프프", JO]) {
    for (const [w, head] of [["점메추", "🍱 점심 메뉴 추천"], ["저메추", "🍽️ 저녁 메뉴 추천"], ["/점메추", "🍱 점심 메뉴 추천"]]) {
        r = say("임@진(후파)", w, rn);
        const ls = r.slice((rn + "|").length).split("\n");
        t("메뉴 추천: " + w + " (" + rn + ")", r.indexOf(rn + "|" + head + "\n") === 0 && ls.length === 4 &&
            /^1\. \S/.test(ls[1]) && /^2\. \S/.test(ls[2]) && /^3\. \S/.test(ls[3]) && new Set(ls.slice(1).map((x) => x.slice(3))).size === 3, r);
    }
}
{
    const seen = new Set();
    for (let i = 0; i < 30; i++) seen.add(say("임@진(후파)", "점메추", "오토3"));
    t("메뉴 추천: 칠 때마다 바뀜", seen.size > 1, seen.size);
}
t("메뉴 추천: 다른 말엔 무반응", say("임@진(후파)", "점메추 해줘", "오토3") === "" && say("임@진(후파)", "점메", "오토3") === "");
t("메뉴 추천: 오토2 에선 무반응", say("임@진(후파)", "점메추", "오토2") === "");
r = say("철수", "/등록_점메추_아무거나", JO);
t("메뉴 추천: 그 이름은 등록 거절", r.indexOf("등록했어요") === -1, r);

// ── 16. 조교방 /갱신 — 오토3·오토3프프 명단 다시 읽기 (2026-12-10 사용자) ──
{
    let list3 = [KMEM(160, "갱신영희", 1), KMEM(161, "옛이름", 1), KMEM(162, "봇자신", 1, { isMe: true })];
    const rs3 = Object.assign(kroom("오토3"), { getMembers: () => jl(list3) });
    main.onKakaoMessage({ room: rs3, message: KMP(161, "옛이름", "안녕", 1) });
    list3 = [KMEM(160, "갱신영희", 1), KMEM(161, "김@이(새이름)", 1), KMEM(162, "봇자신", 1, { isMe: true }), KMEM(160, "갱신영희", 1)];
    sent = [];
    r = sayAll("x", "/갱신", JO);
    t("/갱신: 조교방에 방마다 결과", r.indexOf(JO + "|🔄 명단 갱신") !== -1 && r.indexOf("[오토3사담방] 지금 2명") !== -1 && r.indexOf("[오토3프반] 지금 ") !== -1, r);
    t("/갱신: 새로 적은 사람·바뀐 대화명", r.indexOf("· 새로 적은 사람 1명") !== -1 && r.indexOf("옛이름 → 김@이(새이름)") !== -1, r);
    t("/갱신: 오토3 에는 (양식 안내를 받던 사람이 고쳤으면) 감사 인사만", JSON.stringify(sent.filter((x) => x.indexOf("오토3|") === 0 || x.indexOf("오토3프프|") === 0)) === JSON.stringify(["오토3|김@이(새이름)님 닉네임이 정상적으로 변경되었습니다. 감사합니다."]), sent);
    const st = JSON.parse(fs.readFileSync(path.join(PROJ, "data", "auto3_kakao.json"), "utf8")).rooms["오토3"].users;
    t("/갱신: 감지 기록에 적힘 (봇 자신은 빼고)", st["160"] && st["160"].last === "갱신영희" && st["161"].last === "김@이(새이름)" && !st["162"], st["161"]);
    t("/갱신: 닉변감지에도 나옴", say("x", "/닉변감지", "오토3").indexOf("김@이(새이름)") !== -1);
    t("/갱신: 1분에 한 번", sayAll("x", "/갱신", JO).indexOf("1분 뒤에") !== -1);
    t("/갱신: 조교방에서만", say("x", "/갱신", "오토3") === "" && say("x", "/갱신", "오토3프프") === "");
    min1(); min1();
    list3 = [];
    r = sayAll("x", "/갱신", JO);
    t("/갱신: 목록이 비어 오면 안 바꿈", r.indexOf("[오토3사담방] 멤버 목록이 비어 왔어요") !== -1 &&
        JSON.parse(fs.readFileSync(path.join(PROJ, "data", "auto3_kakao.json"), "utf8")).rooms["오토3"].users["160"] !== undefined, r);
}

// ── 17. 알림 이름으로 최신 대화명 (2026-12-10 사용자: 구*욱(수환) → 구@욱(수환) 인데 카톡 DB 가 옛 이름) ──
{
    min1(); min1();
    let lst = [KMEM(180, "구*욱(수환)", 1)];
    const pr = Object.assign(kroom("오토3"), { getMembers: () => jl(lst) });
    const nameNow = () => (JSON.parse(fs.readFileSync(path.join(PROJ, "data", "auto3_kakao.json"), "utf8")).nameNow || {})["오토3"] || {};
    // 카톡 DB 가 먼저(옛 이름), 알림이 나중(새 이름)
    main.onKakaoMessage({ room: pr, message: KMP(180, "구*욱(수환)", "닉네임 바꿨어요", 1) });
    r = sayAll("구@욱(수환)", "닉네임 바꿨어요", "오토3");
    t("짝짓기: 새 이름이 양식에 맞으면 감사 인사", r.indexOf("오토3|구@욱(수환)님 닉네임이 정상적으로 변경되었습니다. 감사합니다.") !== -1, r);
    t("짝짓기: 기억 (옛 이름과 글자가 겹쳐 바로 씀)", nameNow()["180"] && nameNow()["180"].ok === true && nameNow()["180"].name === "구@욱(수환)", nameNow());
    r = sayAll("x", "/단속", JO);
    t("짝짓기: /단속 에 안 걸림", r.indexOf("[오토3사담방] 부를 사람 없음") !== -1 && r.indexOf("구*욱") === -1, r);
    min1(); min1();
    r = sayAll("x", "/갱신", JO);
    t("짝짓기: /갱신 도 새 이름", r.indexOf("구*욱") === -1 || r.indexOf("구*욱(수환) → 구@욱(수환)") !== -1, r);
    t("짝짓기: /감지 줄", say("x", "/감지", "오토3").indexOf("알림 이름으로 바로잡은 대화명: 1명") !== -1);
    // 알림이 먼저, 카톡 DB 가 나중 — 옛 이름과 겹치는 글자가 없으면 두 번 짝이 맞아야 쓴다
    lst.push(KMEM(181, "멍멍이", 1));
    say("박@식(춘식)", "첫 번째 말", "오토3");
    main.onKakaoMessage({ room: pr, message: KMP(181, "멍멍이", "첫 번째 말", 1) });
    t("짝짓기: 글자가 안 겹치면 한 번으론 안 씀", nameNow()["181"] && nameNow()["181"].ok === false, nameNow()["181"]);
    say("박@식(춘식)", "두 번째 말", "오토3");
    main.onKakaoMessage({ room: pr, message: KMP(181, "멍멍이", "두 번째 말", 1) });
    t("짝짓기: 두 번 맞으면 씀", nameNow()["181"] && nameNow()["181"].ok === true, nameNow()["181"]);
    // 같은 말을 여러 사람이 — 짝짓지 않는다
    say("가@나(다)", "ㅋㅋ", "오토3"); say("라@마(바)", "ㅋㅋ", "오토3");
    main.onKakaoMessage({ room: pr, message: KMP(182, "멍이둘", "ㅋㅋ", 1) });
    t("짝짓기: 헷갈리면 안 함", !nameNow()["182"], nameNow()["182"]);
    // 30초 넘게 떨어진 말은 짝짓지 않는다
    say("새@이(름)", "늦은 말", "오토3"); setNow(Date.now() + 40000);
    main.onKakaoMessage({ room: pr, message: KMP(183, "옛이름셋", "늦은 말", 1) });
    t("짝짓기: 30초 넘으면 안 함", !nameNow()["183"], nameNow()["183"]);
    // 카톡 DB 이름이 바뀌면 DB 를 믿고 기억을 지운다
    lst[0] = KMEM(180, "구@욱(수환)", 1);
    main.onKakaoMessage({ room: pr, message: KMP(180, "구@욱(수환)", "DB 도 바뀜", 1) });
    t("짝짓기: DB 가 따라오면 기억 지움", !nameNow()["180"], nameNow()["180"]);
}

console.log((bad ? "✗ " + bad + "개 실패 / " : "") + ok + "개 통과");
fs.rmSync(HERE, { recursive: true, force: true });
process.exit(bad ? 1 : 0);
