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

let ok = 0, bad = 0;
function t(n, c, i) { if (c) ok++; else { bad++; console.log("FAIL", n, i === undefined ? "" : JSON.stringify(i)); } }

// ── 가짜 StarLight ──
globalThis.FileStream = {
    exists: (p) => fs.existsSync(p),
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
let sent = [], compiled = 0;
globalThis.BotManager = { getCurrentBot: () => ({
    send: (r, m) => { sent.push(r + "|" + m); return true; },
    compile: () => { compiled++; return true; }
}) };
globalThis.Chat = { findRoom: () => null };
const realSetTimeout = setTimeout;
globalThis.setTimeout = (fn) => realSetTimeout(fn, 0);
let fetchLog = [];
globalThis.fetch = async (url) => {
    const u = decodeURIComponent(url.split("?")[0]);
    fetchLog.push(u);
    const R = (status, body) => ({ ok: status >= 200 && status < 300, status, text: async () => body });
    if (u.endsWith("/bot/오토봇3데이터.json")) return R(200, DATA);
    if (u.endsWith("/bot/starlight/오토봇3로더코어.js")) return R(200, CORE);
    if (u.endsWith("/bot/starlight/오토봇3.js")) return R(200, BODY);
    return R(404, "");
};

let roomMedia = [];
function room(name) {
    return { name, isGroupChat: () => true, send: (m) => { sent.push(name + "|" + m); return true; },
        sendMedia: (p) => { roomMedia.push(name + "|" + p); return Promise.resolve({ error: null }); } };
}
function say(sender, msg, rname) {
    sent = [];
    main.onMessage({ room: room(rname), message: msg, sender: { name: sender, id: null } });
    return sent.join("\n");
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
t("/오토3 진단", r.indexOf("🤖 오토봇3 v1202-1s") !== -1 && r.indexOf("방 [오토3] 동작 중 ✅") !== -1, r);

// 기존 봇과 완전히 따로 — 이름이 같은 /내정보 는 오토봇3 방에서만
t("/내정보 (오토3·조교방)", say("x", "/내정보", "오토3").indexOf("오토봇3 로더") !== -1 && say("x", "/내정보", JO).indexOf("오토봇3 로더") !== -1);
t("/내정보 다른 방(오토2)은 무반응", say("x", "/내정보", "오토2") === "" && say("x", "/내정보", "아무방") === "");

// ── 2. 방 ──
for (const rn of ["오토3", "오토3프프", JO]) {
    t("봇테스트 (" + rn + ")", say("철수", "봇테스트", rn).indexOf("오토봇3 정상 동작") !== -1);
}
for (const rn of ["오토2", "오토2프프", "공백기 근무표", "멱살반2", "아무방"]) {
    t("다른 방 무시 (" + rn + ")", say("철수", "봇테스트", rn) === "");
}

// ── 3. 등록 — 오토워커 조교방에서만, 반응은 오토3·오토3프프 ──
r = say("철수", "/등록_출석_밤 11시까지", JO);
t("조교방에서 등록", r.indexOf("등록했어요") !== -1, r);
t("오토3 에서 반응", say("영희", "출석", "오토3") === "오토3|밤 11시까지");
t("오토3프프 에서 반응", say("영희", "출석", "오토3프프") === "오토3프프|밤 11시까지");
t("조교방에선 반응 안 함", say("영희", "출석", JO) === "");
t("오토2 에선 반응 안 함", say("영희", "출석", "오토2") === "");
t("오토3 에서 등록하면 무반응", say("철수", "/등록_장난_x", "오토3") === "" && say("영희", "장난", "오토3") === "");
t("오토3프프 에서 등록하면 무반응", say("철수", "/등록_장난_x", "오토3프프") === "" && say("영희", "장난", "오토3프프") === "");
t("오토3 에서 삭제하면 무반응", say("철수", "/삭제_출석", "오토3") === "" && say("영희", "출석", "오토3") === "오토3|밤 11시까지");
r = say("철수", "/프반_프반공지_프리미엄만", JO);
t("/프반_ 등록", r.indexOf("등록했어요") !== -1, r);
t("/프반_ 은 오토3프프만", say("영희", "프반공지", "오토3프프") === "오토3프프|프리미엄만" && say("영희", "프반공지", "오토3") === "");
r = say("x", "/리스트", JO);
t("조교방 /리스트 는 방별로", r.indexOf("오토3사담방") !== -1 && r.indexOf("오토3프반") !== -1 && r.indexOf("출석") !== -1, r);
r = say("x", "/리스트", "오토3");
t("오토3 /리스트", r.indexOf("출석") !== -1 && r.indexOf("프반공지") === -1, r);
await flush();
t("data 폴더에 저장", fs.existsSync(path.join(PROJ, "data", "등록응답.json")) && fs.existsSync(path.join(PROJ, "data", "프반응답.json")));
r = say("철수", "/삭제_출석", JO);
t("조교방에서 삭제", r.indexOf("지웠어요") !== -1, r);
t("지운 뒤 무반응", say("영희", "출석", "오토3") === "" && say("영희", "출석", "오토3프프") === "");

// ── 4. 고정 사진·삭제내역·감지 ──
roomMedia = [];
say("철수", "확장업데이트", "오토3");
t("확장업데이트 → 사진", roomMedia.join() === "오토3|/sdcard/Download/이지워커업데이트.jpg", roomMedia);
roomMedia = [];
say("철수", "우수수강생", "오토3");
t("우수수강생 은 오토봇3 엔 없음", roomMedia.length === 0, roomMedia);
r = say("x", "/삭제내역1", JO);
t("/삭제내역1 = 오토3 기록", r.indexOf("오토3") !== -1 && r.indexOf("영희") !== -1, r);
t("/감지 (오토3)", say("x", "/감지", "오토3").indexOf("감지") !== -1);

// ── 5. 업데이트 ──
t("관리자 아니면 무시", say("철수", "/오토3업데이트", "오토3") === "");
say("후파", "/오토3업데이트", "오토3");
await flush(); await flush();
t("업데이트 답장에 /오토3 진단", sent.join("\n").indexOf("🤖 오토봇3 v") !== -1, sent);

console.log((bad ? "✗ " + bad + "개 실패 / " : "") + ok + "개 통과");
fs.rmSync(HERE, { recursive: true, force: true });
process.exit(bad ? 1 : 0);
