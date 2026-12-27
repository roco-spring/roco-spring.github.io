import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const ROOT = path.resolve(import.meta.dirname, "..");
const HTML_FILES = [
    "accepted-papers.html",
    "call-for-papers.html",
    "index.html",
    "participate.html",
    "tasks-data.html",
    "evaluation.html",
    "rules-faq.html",
    "team-registration.html"
];

async function source(relative) {
    return readFile(path.join(ROOT, relative), "utf8");
}

test("every site page preserves the shared shell and flow background", async () => {
    for (const file of HTML_FILES) {
        const html = await source(file);
        assert.match(html, /<canvas id="flow-canvas"/u, file);
        assert.match(html, /<header id="site-header"><\/header>/u, file);
        assert.match(html, /<footer id="site-footer"><\/footer>/u, file);
        assert.match(html, /assets\/style\.css/u, file);
        assert.match(html, /assets\/site-layout\.js/u, file);
        assert.match(html, /assets\/flow\.js/u, file);
    }
});

test("all local page, script, stylesheet, and image references resolve", async () => {
    for (const file of HTML_FILES) {
        const html = await source(file);
        const references = [...html.matchAll(/\b(?:href|src)="([^"]+)"/gu)].map((match) => match[1]);
        for (const reference of references) {
            if (/^(?:https?:|mailto:|#|data:)/u.test(reference) || reference === "") {
                continue;
            }
            const [withoutFragment] = reference.split("#");
            const [withoutQuery] = withoutFragment.split("?");
            await assert.doesNotReject(
                access(path.resolve(ROOT, path.dirname(file), withoutQuery)),
                `${file}: ${reference}`
            );
        }
    }
});

test("every local HTML fragment reference has a matching target", async () => {
    for (const file of HTML_FILES) {
        const html = await source(file);
        const references = [...html.matchAll(/href="([^"#]+\.html)?#([^"?]+)"/gu)];
        for (const [, linkedFile, fragment] of references) {
            const targetFile = linkedFile || file;
            const target = await source(targetFile);
            assert.match(target, new RegExp(`\\bid=["']${fragment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["']`, "u"), `${file}: #${fragment}`);
        }
    }
});

test("Leaderboard is the consistent public page name", async () => {
    const index = await source("index.html");
    const evaluation = await source("evaluation.html");
    const chrome = await source("assets/site-chrome.html");

    assert.match(evaluation, /<title>Leaderboard — RoCo-Spring<\/title>/u);
    assert.match(evaluation, /<div class="eyebrow">Leaderboard<\/div>/u);
    assert.match(chrome, /<a href="evaluation\.html">Leaderboard<\/a>/u);
    assert.match(index, /class="button secondary" href="evaluation\.html">Leaderboard<\/a>/u);
    assert.doesNotMatch(chrome, />Evaluation<\/a>/u);
    assert.doesNotMatch(index, /href="evaluation\.html">Evaluation<\/a>/u);
});

test("published leaderboard snapshot contains the frozen final roster", async () => {
    const snapshot = JSON.parse(await source("assets/leaderboard-data.json"));
    const expectedTeams = new Map([
        ["RoCo-14", ["ZXUv2.0", ["optical-flow"]]],
        ["RoCo-19", ["KoreaU_DLmath", ["optical-flow", "stereo-matching", "scene-flow", "exploration"]]],
        ["RoCo-22", ["cactus8603", ["optical-flow", "stereo-matching", "exploration"]]],
        ["RoCo-23", ["PlayStation", ["optical-flow"]]],
        ["RoCo-29", ["VSAI", ["optical-flow"]]],
        ["RoCo-67", ["Anonymous", ["stereo-matching", "exploration"]]]
    ]);
    const result = (fields) => ({ rankChange: 0, matchBasis: "team-id", ...fields });
    const opticalFlow = {
        "RoCo-14": {
            current: result({
                score: 0.307844, springMetric: 0.299, robustSpringMetric: 1.896,
                springTerm: 0.301259, robustSpringTerm: 0.314428,
                submittedAt: "2026-09-08T00:19:00.000Z", benchmarkMethod: "Test",
                benchmarkUrl: "https://spring-benchmark.org/489/"
            }),
            history: [result({
                score: 0.306345, springMetric: 0.298, robustSpringMetric: 1.884,
                springTerm: 0.300252, robustSpringTerm: 0.312438,
                submittedAt: "2026-08-27T22:35:00.000Z", benchmarkMethod: "CAR-WAFT",
                benchmarkUrl: "https://spring-benchmark.org/471/"
            })]
        },
        "RoCo-19": {
            current: result({
                score: 0.429395, springMetric: 0.364, robustSpringMetric: 2.967,
                springTerm: 0.366751, robustSpringTerm: 0.49204,
                submittedAt: "2026-09-07T06:10:00.000Z", benchmarkMethod: "WAFT+",
                benchmarkUrl: "https://spring-benchmark.org/488/"
            })
        },
        "RoCo-22": {
            current: result({
                score: 0.363957, springMetric: 0.388, robustSpringMetric: 2.032,
                springTerm: 0.390932, robustSpringTerm: 0.336982,
                submittedAt: "2026-09-09T21:47:00.000Z", benchmarkMethod: "PairBridge",
                benchmarkUrl: "https://spring-benchmark.org/492/"
            })
        },
        "RoCo-23": {
            current: result({
                score: 0.211795, springMetric: 0.268, robustSpringMetric: 0.926,
                springTerm: 0.270025, robustSpringTerm: 0.153566,
                submittedAt: "2026-09-14T08:39:00.000Z", benchmarkMethod: "SPEAR-L-K1",
                benchmarkUrl: "https://spring-benchmark.org/517/"
            })
        },
        "RoCo-29": {
            current: result({
                score: 1.103783, springMetric: 1.411, robustSpringMetric: 4.739,
                springTerm: 1.421662, robustSpringTerm: 0.785904,
                submittedAt: "2026-09-03T16:56:00.000Z", benchmarkMethod: "Method 1",
                benchmarkUrl: "https://spring-benchmark.org/474/"
            })
        }
    };
    opticalFlow["RoCo-14"].history.push(opticalFlow["RoCo-14"].current);
    for (const teamId of ["RoCo-19", "RoCo-22", "RoCo-23", "RoCo-29"]) {
        opticalFlow[teamId].history = [opticalFlow[teamId].current];
    }
    const stereo = {
        "RoCo-19": result({
            score: 0.117581, springMetric: 0.457, robustSpringMetric: 1.898,
            springTerm: 0.132291, robustSpringTerm: 0.10287,
            submittedAt: "2026-09-20T02:12:00.000Z", benchmarkMethod: "CorrDrop-Stereo",
            benchmarkUrl: "https://spring-benchmark.org/522/"
        }),
        "RoCo-22": result({
            score: 0.145595, springMetric: 0.471, robustSpringMetric: 2.857,
            springTerm: 0.136344, robustSpringTerm: 0.154847,
            submittedAt: "2026-09-08T07:13:00.000Z", benchmarkMethod: "StableBridge",
            benchmarkUrl: "https://spring-benchmark.org/490/"
        }),
        "RoCo-67": {
            current: result({
                score: 0.136734, springMetric: 0.474, robustSpringMetric: 2.514,
                springTerm: 0.137212, robustSpringTerm: 0.136256,
                submittedAt: "2026-10-01T07:02:00.000Z", benchmarkMethod: "M03",
                benchmarkUrl: "https://spring-benchmark.org/531/"
            }),
            earlier: result({
                score: 0.14695, springMetric: 0.471, robustSpringMetric: 2.907,
                springTerm: 0.136344, robustSpringTerm: 0.157557,
                submittedAt: "2026-10-01T06:01:00.000Z", benchmarkMethod: "M02",
                benchmarkUrl: "https://spring-benchmark.org/530/"
            })
        }
    };
    const sceneFlow = result({
        score: 0.241302, springMetric: 0.105324, robustSpringMetric: 0.377281,
        springTerm: 0.105324, robustSpringTerm: 0.377281,
        submittedAt: "2026-09-14T10:44:00.000Z", benchmarkMethod: "Q4-Independent",
        benchmarkUrl: "https://spring-benchmark.org/518/",
        springComponents: { d1: 0.568, d2: 0.836, flow: 0.328 },
        robustSpringComponents: { d1: 4.408, d2: 4.761, flow: 2.304 }
    });

    assert.deepEqual(Object.keys(snapshot).sort(), [
        "baselines", "schemaVersion", "scoringConvention", "sourceLabel",
        "syncStatus", "teams", "updatedAt"
    ]);
    assert.equal(snapshot.schemaVersion, 2);
    assert.equal(snapshot.scoringConvention, "organizer-approved-additive-proxy");
    assert.equal(snapshot.syncStatus, "final");
    assert.equal(
        snapshot.sourceLabel,
        "Final leaderboard frozen at October 1, 2026, 23:59 Anywhere on Earth"
    );
    assert.equal(snapshot.updatedAt, "2026-10-02T11:59:00.000Z");
    assert.equal(new Date(snapshot.updatedAt).toISOString(), snapshot.updatedAt);
    assert.deepEqual(snapshot.baselines, {
        "optical-flow": {
            spring: 0.9925,
            medianDisagreement: 4.16,
            robustSpringProxy: 6.03,
            methodCount: 8
        },
        "stereo-matching": {
            spring: 3.4545,
            medianDisagreement: 16.18,
            robustSpringProxy: 18.4505,
            methodCount: 4
        },
        "scene-flow": {
            methodCount: 2,
            spring: { disparity1Abs: 7.466, disparity2Abs: 7.5935, flowEpe: 2.527 },
            medianDisagreement: { disparity1Abs: 17.005, disparity2Abs: 0.215, flowEpe: 4.21 },
            robustSpringProxy: { disparity1Abs: 24.471, disparity2Abs: 7.8085, flowEpe: 6.737 }
        }
    });
    assert.equal(snapshot.teams.length, expectedTeams.size);
    assert.equal(new Set(snapshot.teams.map((team) => team.teamId)).size, expectedTeams.size);
    const cutoff = Date.parse("2026-10-02T12:00:00.000Z");
    const serialized = JSON.stringify(snapshot);
    for (const excluded of ["SPEAR-L-K3", "/521/", "/536/", "/539/"]) {
        assert.equal(serialized.includes(excluded), false, excluded);
    }
    for (const team of snapshot.teams) {
        const expected = expectedTeams.get(team.teamId);
        assert.ok(expected, team.teamId);
        assert.equal(team.teamName, expected[0], team.teamId);
        assert.deepEqual(team.registeredTracks, expected[1], team.teamId);
        assert.equal(team.pendingSubmissions, undefined, team.teamId);
        assert.deepEqual(Object.keys(team).sort(), [
            "registeredTracks", "results", "submissionHistory", "teamId", "teamName"
        ]);
        const entries = [
            ...Object.values(team.results),
            ...Object.values(team.submissionHistory).flat()
        ];
        assert.ok(entries.length > 0, team.teamId);
        for (const entry of entries) {
            assert.ok(Date.parse(entry.submittedAt) < cutoff, entry.benchmarkUrl);
            assert.equal(Number.isFinite(entry.score), true, entry.benchmarkUrl);
        }
    }
    assert.deepEqual(snapshot.teams.map((team) => team.teamId), [
        "RoCo-67", "RoCo-22", "RoCo-19", "RoCo-23", "RoCo-29", "RoCo-14"
    ]);
    const byId = new Map(snapshot.teams.map((team) => [team.teamId, team]));
    assert.deepEqual(byId.get("RoCo-14").results["optical-flow"], opticalFlow["RoCo-14"].current);
    assert.deepEqual(byId.get("RoCo-14").submissionHistory["optical-flow"], opticalFlow["RoCo-14"].history);
    for (const teamId of ["RoCo-19", "RoCo-22", "RoCo-23", "RoCo-29"]) {
        assert.deepEqual(byId.get(teamId).results["optical-flow"], opticalFlow[teamId].current, teamId);
        assert.deepEqual(
            byId.get(teamId).submissionHistory["optical-flow"],
            opticalFlow[teamId].history,
            teamId
        );
    }
    assert.deepEqual(byId.get("RoCo-19").results["stereo-matching"], stereo["RoCo-19"]);
    assert.deepEqual(byId.get("RoCo-19").submissionHistory["stereo-matching"], [stereo["RoCo-19"]]);
    assert.deepEqual(byId.get("RoCo-22").results["stereo-matching"], stereo["RoCo-22"]);
    assert.deepEqual(byId.get("RoCo-22").submissionHistory["stereo-matching"], [stereo["RoCo-22"]]);
    assert.deepEqual(byId.get("RoCo-67").results["stereo-matching"], stereo["RoCo-67"].current);
    assert.deepEqual(byId.get("RoCo-67").submissionHistory["stereo-matching"], [
        stereo["RoCo-67"].earlier,
        stereo["RoCo-67"].current
    ]);
    assert.deepEqual(byId.get("RoCo-19").results["scene-flow"], sceneFlow);
    assert.deepEqual(byId.get("RoCo-19").submissionHistory["scene-flow"], [sceneFlow]);
    assert.deepEqual(byId.get("RoCo-19").results["cross-task"], {
        rankChange: 0,
        score: 0.262759,
        springMetric: 0.201455,
        robustSpringMetric: 0.324064,
        springTerm: 0.201455,
        robustSpringTerm: 0.324064,
        submittedAt: "2026-09-20T02:12:00.000Z",
        benchmarkMethod: "Combined quantitative tracks",
        benchmarkUrl: "https://spring-benchmark.org/",
        matchBasis: "cross-task"
    });

    const crossTaskTeams = snapshot.teams.filter((team) =>
        ["optical-flow", "stereo-matching", "scene-flow"]
            .every((track) => team.registeredTracks.includes(track))
    );
    assert.equal(crossTaskTeams.length, 1);
    assert.equal(crossTaskTeams[0].teamId, "RoCo-19");
});

test("leaderboard baselines are per-method additive-proxy medians", async () => {
    const snapshot = JSON.parse(await source("assets/leaderboard-data.json"));
    const median = (values) => {
        const ordered = [...values].sort((left, right) => left - right);
        const middle = Math.floor(ordered.length / 2);
        const result = ordered.length % 2 === 1
            ? ordered[middle]
            : (ordered[middle - 1] + ordered[middle]) / 2;
        return Number(result.toFixed(6));
    };
    const scalarBaseline = (rows) => ({
        spring: median(rows.map(([clean]) => clean)),
        medianDisagreement: median(rows.map(([, delta]) => delta)),
        robustSpringProxy: median(rows.map(([clean, delta]) => clean + delta))
    });
    const opticalFlow = [
        [0.643, 3.620], [0.723, 3.770], [1.040, 7.010], [1.476, 5.640],
        [0.914, 4.030], [0.945, 2.980], [4.162, 4.290], [2.288, 7.250]
    ];
    const stereo = [
        [3.025, 16.570], [1.516, 15.790], [3.884, 21.900], [4.594, 12.110]
    ];
    assert.deepEqual(scalarBaseline(opticalFlow), {
        spring: snapshot.baselines["optical-flow"].spring,
        medianDisagreement: snapshot.baselines["optical-flow"].medianDisagreement,
        robustSpringProxy: snapshot.baselines["optical-flow"].robustSpringProxy
    });
    assert.deepEqual(scalarBaseline(stereo), {
        spring: snapshot.baselines["stereo-matching"].spring,
        medianDisagreement: snapshot.baselines["stereo-matching"].medianDisagreement,
        robustSpringProxy: snapshot.baselines["stereo-matching"].robustSpringProxy
    });

    const sceneFlow = [
        { clean: [7.890, 8.076, 2.526], delta: [21.900, 0.290, 3.390] },
        { clean: [7.042, 7.111, 2.528], delta: [12.110, 0.140, 5.030] }
    ];
    const componentMedians = (selector) => [0, 1, 2].map((index) =>
        median(sceneFlow.map((row) => selector(row, index)))
    );
    assert.deepEqual(componentMedians((row, index) => row.clean[index]), [7.466, 7.5935, 2.527]);
    assert.deepEqual(componentMedians((row, index) => row.delta[index]), [17.005, 0.215, 4.21]);
    assert.deepEqual(
        componentMedians((row, index) => row.clean[index] + row.delta[index]),
        [24.471, 7.8085, 6.737]
    );
});

test("leaderboard UI is data-driven, documents the additive proxy, and is wired on both pages", async () => {
    const index = await source("index.html");
    const evaluation = await source("evaluation.html");
    const script = await source("assets/leaderboard.js");
    const liveAdapter = await source("assets/leaderboard-live.js");
    const style = await source("assets/style.css");

    assert.ok(evaluation.indexOf('id="leaderboards"') < evaluation.indexOf('<div class="eyebrow">Metric</div>'));
    assert.match(evaluation, /data-leaderboard-root data-mode="full"/u);
    assert.doesNotMatch(evaluation, /data-leaderboard-refresh/u);
    assert.doesNotMatch(evaluation, /leaderboard-live\.js/u);
    assert.doesNotMatch(index, /leaderboard-live\.js/u);
    assert.match(evaluation, /Freeze instant:/u);
    assert.match(evaluation, /October 1, 2026, 23:59 Anywhere on Earth/u);
    assert.match(evaluation, /SPEAR-L-K3/u);
    assert.match(evaluation, /exact RoCo team ID first[\s\S]{0,220}unique normalized team-name\s+substring/u);
    assert.match(evaluation, /E<sub>R,proxy<\/sub> = E<sub>S<\/sub> \+ &Delta;/u);
    assert.match(evaluation, /not presented as an exact corrupted-input[\s\S]{0,30}ground-truth measurement/u);
    assert.match(index, /<h2 id="winners-heading">Final Challenge Winners<\/h2>/u);
    assert.match(index, /RbS-Score 0\.211795/u);
    assert.match(index, /<h2 id="leaderboard-preview-heading">Top Three by Track<\/h2>/u);
    assert.match(index, /data-leaderboard-root data-mode="preview"/u);
    assert.match(index, /Open full leaderboard/u);
    assert.match(index, /assets\/leaderboard\.js/u);
    assert.match(evaluation, /assets\/leaderboard\.js/u);
    assert.match(script, /The final published standings are visible\./u);

    for (const label of ["Optical Flow", "Stereo Matching", "Scene Flow", "Cross-Task"]) {
        assert.ok(script.includes(`label: "${label}"`), label);
    }
    for (const column of ["Rank", "Change", "Team", "Method Name", "RbS-Score", "Spring Submission Time"]) {
        assert.ok(script.includes(`"${column}"`), column);
    }
    for (const definition of [
        '{ method: "SEA-RAFT", resultId: 291, springMetric: 0.363, disagreement: 2.960, submittedAt: "2025-11-23T10:05:00Z" }',
        '{ method: "MS-RAFT+", resultId: 51, springMetric: 0.643, disagreement: 3.620, submittedAt: "2022-11-01T13:00:00Z" }',
        '{ method: "FlowFormer", resultId: 54, springMetric: 0.723, disagreement: 3.770, submittedAt: "2022-11-01T13:00:00Z" }',
        '{ method: "FlowNet2", resultId: 56, springMetric: 1.040, disagreement: 7.010, submittedAt: "2022-05-01T09:29:00Z" }',
        '{ method: "RoCo-Spring Team Baselines-Optical Flow", resultId: 460, springMetric: 1.493, disagreement: 4.360, submittedAt: "2026-08-14T14:16:00Z" }',
        '{ method: "RAFT", resultId: 52, springMetric: 1.476, disagreement: 5.640, submittedAt: "2022-11-01T13:00:00Z" }',
        '{ method: "GMA", resultId: 53, springMetric: 0.914, disagreement: 4.030, submittedAt: "2022-11-01T13:00:00Z" }',
        '{ method: "GMFlow", resultId: 58, springMetric: 0.945, disagreement: 2.980, submittedAt: "2022-11-01T13:00:00Z" }',
        '{ method: "RAFT-3D (K)", resultId: 71, springMetric: 2.528, disagreement: 5.030, submittedAt: "2022-11-08T16:15:00Z" }',
        '{ method: "M-FUSE (K)", resultId: 64, springMetric: 2.526, disagreement: 3.390, submittedAt: "2022-11-01T13:00:00Z" }',
        '{ method: "SPyNet", resultId: 55, springMetric: 4.162, disagreement: 4.290, submittedAt: "2022-11-01T13:00:00Z" }',
        '{ method: "PWCNet", resultId: 57, springMetric: 2.288, disagreement: 7.250, submittedAt: "2022-11-01T13:00:00Z" }',
        '{ method: "RAFT-Stereo", resultId: 66, springMetric: 3.025, disagreement: 16.570, submittedAt: "2022-11-01T13:00:00Z" }',
        '{ method: "ACVNet", resultId: 68, springMetric: 1.516, disagreement: 15.790, submittedAt: "2022-11-01T13:00:00Z" }',
        '{ method: "RoCo-Spring Team Baselines-Stereo", resultId: 458, springMetric: 3.875, disagreement: 18.908, submittedAt: "2026-08-13T00:24:00Z" }',
        '{ method: "LEAStereo", resultId: 60, springMetric: 3.884, disagreement: 21.900, submittedAt: "2022-11-01T13:00:00Z" }',
        '{ method: "GANet", resultId: 59, springMetric: 4.594, disagreement: 12.110, submittedAt: "2022-11-01T13:00:00Z" }',
        '{ method: "GANet (K)", resultId: 204, springMetric: 5.287, disagreement: 6.440, submittedAt: "2025-03-07T10:25:00Z" }',
        '{ method: "LEAStereo (K)", resultId: 205, springMetric: 6.145, disagreement: 8.240, submittedAt: "2025-03-07T11:32:00Z" }'
    ]) {
        assert.ok(script.includes(definition), definition);
    }
    assert.match(script, /method: "M-FUSE \(K\)",\s*resultId: 64,\s*springComponents: \{ d1: 7\.890, d2: 8\.076, flow: 2\.526 \},\s*disagreementComponents: \{ d1: 21\.900, d2: 0\.290, flow: 3\.390 \}/u);
    assert.match(script, /method: "RAFT-3D \(K\)",\s*resultId: 71,\s*springComponents: \{ d1: 7\.042, d2: 7\.111, flow: 2\.528 \},\s*disagreementComponents: \{ d1: 12\.110, d2: 0\.140, flow: 5\.030 \}/u);
    assert.match(script, /method: "RoCo-Spring Team Baselines-Scene Flow",\s*resultId: 462,\s*springComponents: \{ d1: 3\.875, d2: 3\.802, flow: 1\.250 \},\s*disagreementComponents: \{ d1: 18\.908, d2: 18\.590, flow: 6\.813 \}/u);
    assert.match(script, /disagreementComponents: \{ d1: 21\.900, d2: 0\.290, flow: 3\.390 \},\s*submittedAt: "2022-11-01T13:00:00Z"/u);
    assert.match(script, /disagreementComponents: \{ d1: 12\.110, d2: 0\.140, flow: 5\.030 \},\s*submittedAt: "2022-11-08T16:15:00Z"/u);
    assert.match(script, /Array\.isArray\(team\.submissionHistory\?\.\[trackKey\]\)/u);
    assert.match(script, /distinct\.set\(resultIdentity\(result, index\), normalizeResult\(result\)\)/u);
    assert.match(script, /score: roundMetric\(0\.5 \* springTerm \+ 0\.5 \* robustSpringTerm\)/u);
    assert.match(script, /entry\.springComponents\.d1 \/ springBaseline\.d1/u);
    assert.match(script, /robustSpringComponents\.flow \/ robustBaseline\.flow/u);
    assert.match(script, /benchmarkUrl: `https:\/\/spring-benchmark\.org\/\$\{entry\.resultId\}\//u);
    assert.match(script, /const allRows = rowsForTrack\(snapshot, track\.key\)/u);
    assert.match(script, /Rows labeled Baseline are score-sorted, unranked Spring-Team references with complete Spring and RobustSpring metrics/u);
    assert.match(style, /\.leaderboard-row--baseline/u);
    assert.match(style, /\.leaderboard-baseline-badge/u);
    assert.match(style, /\.leaderboard-method-cell/u);
    assert.match(script, /node\.textContent = "— 0"/u);
    assert.match(script, /return "—"/u);
    assert.match(script, /isFiniteNumber\(row\.rank\) \? String\(row\.rank\) : "—"/u);
    assert.match(script, /Scroll horizontally to see every column\./u);
    assert.match(script, /window\.RoCoLeaderboard = Object\.freeze/u);
    assert.match(script, /setDataSource\(loader\)/u);
    assert.match(script, /return initialRefreshPromise\.then\(\(\) =>/u);
    assert.match(script, /refresh\(\{ force: false, announce: false \}\)/u);
    assert.match(script, /refresh\(\{ force: true, announce: true \}\)/u);
    assert.equal((script.match(/force: true/gu) || []).length, 1);
    assert.match(script, /syncState === "stale"/u);
    assert.match(script, /stale cached standings remain visible/u);
    assert.match(script, /snapshot\.sourceLabel \|\| "Organizer-published leaderboard snapshot"/u);
    assert.match(script, /return `\$\{label\} · stale cache`/u);
    assert.match(script, /generation !== refreshGeneration/u);
    assert.match(script, /left\.teamId\.localeCompare\(right\.teamId/u);
    assert.match(script, /numericDifference\(left\.robustSpringTerm, right\.robustSpringTerm\)/u);
    assert.match(script, /numericDifference\(left\.springTerm, right\.springTerm\)/u);
    assert.match(liveAdapter, /httpsCallable\(functions, "refreshLeaderboard"/u);
    assert.match(liveAdapter, /force: force === true/u);
    assert.match(liveAdapter, /response\.data\.syncStatus/u);
    assert.match(liveAdapter, /status === "fresh"/u);
    assert.match(liveAdapter, /status === "cache-hit"/u);
    assert.match(liveAdapter, /status === "stale-cache"/u);
    assert.match(liveAdapter, /installDataSource: installLiveDataSource/u);
    assert.match(liveAdapter, /\["localhost", "127\.0\.0\.1"\]/u);
    assert.match(liveAdapter, /import\("\.\/firebase-config\.js"\)/u);
    assert.match(evaluation, /0\.9925/u);
    assert.match(evaluation, /18\.4505/u);
    assert.match(evaluation, /24\.471/u);
    assert.match(evaluation, /arithmetic mean of a team's Optical Flow/u);
    assert.match(evaluation, /most recently submitted complete method/u);
    assert.match(evaluation, /Lower organizer-issued numeric team ID/u);
    assert.match(evaluation, /Lower immutable numeric Spring result ID/u);
    assert.match(evaluation, /separate RobustSpring upload time is not exposed publicly/u);
});

test("site headings and named resources use consistent capitalization", async () => {
    const pages = await Promise.all(HTML_FILES.map(source));
    const html = pages.join("\n");

    for (const required of [
        "Four Challenge Tracks",
        "Competition Schedule",
        "Invited Speaker",
        "Sponsors &amp; Acknowledgements",
        "Step-by-Step Participation",
        "Task-Specific Error Metrics",
        "Frequently Asked Questions",
        "Register or Manage Your Team",
    ]) {
        assert.ok(html.includes(required), required);
    }

    assert.doesNotMatch(html, /starting kit/u);
    assert.doesNotMatch(html, /Starter kit/u);
    assert.match(html, /GitHub Starter Kit/u);
});

test("homepage and Participate registration placeholders link to the live page", async () => {
    const index = await source("index.html");
    const participate = await source("participate.html");
    assert.match(index, /href="team-registration\.html"[\s\S]{0,180}Existing teams can review their registration/u);
    assert.match(participate, /href="team-registration\.html"[\s\S]{0,160}Review an existing/u);
});

test("the devkit is the published GitHub resource and support destinations are active", async () => {
    const index = await source("index.html");
    const participate = await source("participate.html");
    const faq = await source("rules-faq.html");

    assert.match(index, /class="button starter-kit"[\s\S]{0,180}https:\/\/github\.com\/hmorimitsu\/roco-spring-devkit/u);
    assert.match(index, /<span>GitHub Starter Kit<\/span>/u);
    assert.match(index, /GitHub Starter Kit:[\s\S]{0,180}hmorimitsu\/roco-spring-devkit/u);
    assert.doesNotMatch(index, /roco-spring\/roco-spring\.github\.io/u);
    assert.match(participate, /https:\/\/github\.com\/hmorimitsu\/roco-spring-devkit/u);
    const stepFour = participate.match(
        /<li class="step-card">[\s\S]*?<div class="step-number" aria-hidden="true">4<\/div>[\s\S]*?<\/li>/u
    )?.[0] ?? "";
    assert.match(stepFour, /<h3>Install the Starter Kit<\/h3>/u);
    assert.match(
        stepFour,
        /class="button starter-kit" href="https:\/\/github\.com\/hmorimitsu\/roco-spring-devkit"[\s\S]*?target="_blank" rel="noopener noreferrer"/u
    );
    assert.match(stepFour, /class="button-icon"[\s\S]*?<span>GitHub Starter Kit<\/span>/u);
    for (const html of [participate, faq]) {
        assert.match(html, /https:\/\/github\.com\/roco-spring\/roco-spring\.github\.io\/issues/u);
        assert.match(html, /https:\/\/github\.com\/roco-spring\/roco-spring\.github\.io\/issues\/new\/choose/u);
    }

    const activeParticipate = participate.replace(/<!--[\s\S]*?-->/gu, "");
    const activeFaq = faq.replace(/<!--[\s\S]*?-->/gu, "");
    assert.doesNotMatch(activeParticipate, /GitHub repository:[\s\S]{0,120}Coming soon/u);
    assert.doesNotMatch(activeParticipate, /GitHub issues:[\s\S]{0,120}Coming soon/u);
    assert.doesNotMatch(activeParticipate, /Discussion forum:[\s\S]{0,120}Coming soon/u);
    assert.doesNotMatch(activeFaq, /GitHub issues:[\s\S]{0,120}Coming soon/u);
    assert.doesNotMatch(activeFaq, /Discussion forum:[\s\S]{0,120}Coming soon/u);
});

test("homepage includes the requested sponsor and project-specific acknowledgements", async () => {
    const index = await source("index.html");
    const chrome = await source("assets/site-chrome.html");
    const normalized = index
        .replace(/<[^>]+>/gu, " ")
        .replace(/\s+/gu, " ")
        .replace(/\s+([.,])/gu, "$1")
        .trim();

    assert.match(index, /<section class="section support-section" id="sponsors">/u);
    assert.match(chrome, /href="index\.html#schedule">Schedule<\/a>/u);
    assert.match(chrome, /href="index\.html#sponsors">Sponsors<\/a>/u);
    assert.ok(normalized.includes(
        "This event is supported by the SFB-TRR 161 Quantitative Methods for Visual Computing."
    ));
    assert.ok(normalized.includes(
        "Shashank Agnihotri and Margret Keuper acknowledge funding by the DFG Research Unit 5336 – Learning to Sense (L2S)."
    ));
    assert.ok(normalized.includes(
        "Margret Keuper acknowledges funding by BMFTR project TrackOpt (01IS24074A-D)."
    ));
    assert.ok(normalized.includes(
        "Andres Bruhn and Victor Oei acknowledge funding by the Deutsche Forschungsgemeinschaft (DFG, German Research Foundation) – Project-ID 251654672 – TRR 161: Quantitative Methods for Visual Computing (B04, A07)."
    ));
    assert.ok(normalized.includes(
        "Katrin Bauer and Andres Bruhn acknowledge funding by the Deutsche Forschungsgemeinschaft (DFG, German Research Foundation) – Project-ID 533085500 – Robust Optical Flow."
    ));
    assert.ok(normalized.includes(
        "Katrin Bauer and Victor Oei acknowledge support from the International Max Planck Research School for Intelligent Systems (IMPRS-IS)."
    ));

    for (const asset of [
        "img/logos/dfg.png",
        "img/logos/l2s.svg",
        "img/logos/sfb-trr161.png",
        "img/logos/imprs-is.png"
    ]) {
        assert.ok(index.includes(`src="${asset}"`), asset);
        await assert.doesNotReject(access(path.join(ROOT, asset)), asset);
    }
    assert.match(index, /href="https:\/\/www\.sfbtrr161\.de\/"[\s\S]{0,220}SFB-TRR 161/u);
    assert.match(index, /href="https:\/\/imprs\.is\.mpg\.de\/"/u);
    assert.doesNotMatch(index, /https:\/\/imprs-is\.mpg\.de\//u);
});

test("Noah Berenguel Senn and Steffen Jung appear in the requested organizer positions", async () => {
    const index = await source("index.html");
    const organizerSection = index.match(
        /<div class="organizer-grid content-card">([\s\S]*?)<\/section>/u
    )?.[1] ?? "";

    assert.match(
        organizerSection,
        /Katrin Bauer[\s\S]*Noah Berenguel Senn[\s\S]*Steffen Jung[\s\S]*Henrique Morimitsu/u
    );
    const organizerNames = [...organizerSection.matchAll(/<img class="organizer-photo"[^>]+alt="([^"]+)">/gu)]
        .map((match) => match[1]);
    assert.equal(
        organizerNames.indexOf("Steffen Jung"),
        organizerNames.indexOf("Noah Berenguel Senn") + 1,
        "Steffen must remain immediately after Noah"
    );
    assert.match(
        organizerSection,
        /<img class="organizer-photo" src="img\/berenguel-senn\.jpg" alt="Noah Berenguel Senn">/u
    );
    assert.match(
        organizerSection,
        /<strong>Noah Berenguel Senn<\/strong><span>University of Stuttgart<\/span>/u
    );
    await assert.doesNotReject(
        access(path.join(ROOT, "img/berenguel-senn.jpg")),
        "Noah Berenguel Senn portrait"
    );
    assert.match(
        organizerSection,
        /<img class="organizer-photo" src="img\/jung\.jpg" alt="Steffen Jung">/u
    );
    assert.match(
        organizerSection,
        /href="https:\/\/jung\.vision\/" target="_blank"\s*rel="noopener noreferrer">Steffen Jung<\/a><\/strong><span>University of Mannheim<\/span>/u
    );
    await assert.doesNotReject(
        access(path.join(ROOT, "img/jung.jpg")),
        "Steffen Jung portrait"
    );
});

test("Call for Papers is a dedicated tab with four concise tracks and exact submission rules", async () => {
    const callForPapers = (await source("call-for-papers.html")).replace(/\s+/gu, " ");
    const participate = (await source("participate.html")).replace(/\s+/gu, " ");
    const rules = (await source("rules-faq.html")).replace(/\s+/gu, " ");
    const chrome = (await source("assets/site-chrome.html")).replace(/\s+/gu, " ");

    assert.match(callForPapers, /<title>Call for Papers — RoCo-Spring<\/title>/u);
    assert.match(
        chrome,
        /Participate<\/a> <a href="call-for-papers\.html">Call for Papers<\/a> <a href="accepted-papers\.html">Accepted Papers<\/a> <a href="tasks-data\.html">Tasks &amp; Data<\/a>/u
    );
    assert.match(chrome, /<footer[\s\S]*href="call-for-papers\.html">Call for Papers<\/a>/u);
    for (const track of ["Optical Flow", "Stereo Matching", "Scene Flow", "Exploration Track"]) {
        assert.match(callForPapers, new RegExp(`<h3>${track}<\\/h3>`, "u"), track);
    }
    assert.equal((callForPapers.match(/class="track-card(?: track-card--exploration)?"/gu) ?? []).length, 4);
    assert.match(
        callForPapers,
        /href="https:\/\/media\.neurips\.cc\/Conferences\/NeurIPS2026\/Formatting_Instructions_For_NeurIPS_2026\.zip"[^>]*>NeurIPS 2026 paper template<\/a>/u
    );
    assert.match(callForPapers, /main paper must be 4–6 pages/u);
    assert.match(callForPapers, /References and an optional appendix may follow and do not count/u);
    assert.match(callForPapers, /Every quantitative or Exploration Track entry must be accompanied by a workshop paper/u);
    assert.match(callForPapers, /\\usepackage\[sglblindworkshop\]\{neurips_2026\}/u);
    assert.match(callForPapers, /Submissions are single-blind; author identities remain visible to reviewers/u);
    assert.match(callForPapers, /exact registered <strong>team number<\/strong> and <strong>team name<\/strong> in the paper abstract/u);
    assert.match(participate, /exact team number and registered team name in the abstract/u);
    assert.match(participate, /href="call-for-papers\.html#submission-requirements">Call for Papers<\/a>/u);
    assert.equal((rules.match(/href="call-for-papers\.html#reproducibility"/gu) ?? []).length, 2);
    assert.match(rules, /href="call-for-papers\.html">Call for Papers<\/a>/u);
});

test("the invited speaker portrait links to the verified Google Scholar profile", async () => {
    const index = await source("index.html");
    const speaker = {
        name: "Matteo Poggi",
        homepage: "https://scholar.google.com/citations?user=bve0VwgAAAAJ&amp;hl=en",
        portrait: "img/speakers/matteo-poggi.webp"
    };

    assert.match(index, /<section class="section" id="speaker"/u);
    assert.match(index, /<h2 id="speaker-heading">Invited Speaker<\/h2>/u);
    assert.ok(index.includes(`href="${speaker.homepage}"`), speaker.name);
    assert.ok(index.includes(`src="${speaker.portrait}"`), speaker.name);
    assert.match(
        index,
        new RegExp(
            `<a href="${speaker.homepage.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^>]*>${speaker.name}<\\/a>`,
            "u"
        ),
        speaker.name
    );
    assert.doesNotMatch(index, /Jia Deng|Fatih Porikli/u);
    await assert.doesNotReject(access(path.join(ROOT, speaker.portrait)), speaker.portrait);
});

test("the homepage schedule is linked from the Schedule tab", async () => {
    const index = await source("index.html");
    const chrome = await source("assets/site-chrome.html");

    assert.match(chrome, /<a href="index\.html">Overview<\/a>\s*<a href="index\.html#schedule">Schedule<\/a>/u);
    assert.match(index, /class="button schedule-cta" href="#schedule">Schedule<\/a>/u);
    assert.match(index, /<section class="section" id="schedule"/u);
    const previewAt = index.indexOf('id="leaderboard-preview-heading"');
    const speakerAt = index.indexOf('id="speaker"');
    const scheduleAt = index.indexOf('id="schedule"');
    const datasetsAt = index.indexOf("Spring and RobustSpring");
    assert.ok(previewAt < speakerAt && speakerAt < scheduleAt && scheduleAt < datasetsAt);
    assert.match(index, /<h2>Competition Schedule<\/h2>\s*<\/div>\s*<p class="competition-closed">The competition has now concluded, and submissions are now closed\. See you at the workshop :\)<\/p>/u);
    assert.doesNotMatch(index, /September 25, 2026 <span class="new-deadline-badge">NEW<\/span>/u);
    for (const item of [
        "14:45–14:50",
        "Opening Remarks",
        "14:50–15:30",
        "Invited Talk:",
        "15:30–15:45",
        "Questions and Discussion with Matteo Poggi",
        "15:45–16:05",
        "Oral Presentation: Team RoCo-19 (15 min talk + 5 min discussion)",
        "16:05–16:20",
        "Oral Presentation: Team RoCo-23 (10 min talk + 5 min discussion)",
        "16:20–16:30",
        "Closing Remarks",
        "16:30–17:00",
        "Extended Poster Session",
        "MR C4.2",
        "14:45–17:00"
    ]) {
        assert.ok(index.includes(item), item);
    }
    assert.doesNotMatch(index, /Detailed program to be announced/u);
});

test("winner cards cite the OpenReview papers and author lists", async () => {
    const index = await source("index.html");
    const evaluation = await source("evaluation.html");

    for (const page of [index, evaluation]) {
        assert.match(page, /class="winner-grid"/u);
        assert.match(page, /https:\/\/openreview\.net\/forum\?id=FMtSmCxOFk/u);
        assert.match(page, /SPEAR: Staged Pre-training and Expert Adapter Routing for Generalizable Optical Flow Learning/u);
        assert.match(page, /Takahiro Shindo, Taiju Watanabe/u);
        assert.match(page, /https:\/\/openreview\.net\/forum\?id=YG4vxor9aA/u);
        assert.match(page, /Robust Stereo Matching under Missing Correspondence Evidence/u);
        assert.match(page, /Minji Jeon, Donggun Kim, Jeongbin You, Seungsang Oh/u);
        assert.match(page, /https:\/\/openreview\.net\/forum\?id=2hM9uf3sw6/u);
        assert.match(page, /Robust Scene Flow via Task-Wise Adaptation of Pretrained Stereo and Optical Flow/u);
        assert.match(page, /Donggun Kim, Minji Jeon, Jeongbin You, Seungsang Oh/u);
    }
});

test("accepted papers page lists orals first, then the remaining papers by submission number", async () => {
    const page = await source("accepted-papers.html");
    const chrome = (await source("assets/site-chrome.html")).replace(/\s+/gu, " ");
    const leaderboard = await source("assets/leaderboard.js");

    assert.match(page, /<title>Accepted Papers — RoCo-Spring<\/title>/u);
    assert.match(chrome, /href="accepted-papers\.html">Accepted Papers<\/a>/u);
    assert.match(page, /All papers accepted for Oral Presentation will also have a Poster presentation\./u);
    assert.match(page, /id="poster-instructions"/u);
    assert.match(page, /61 cm \(W\) × 85 cm \(H\) Portrait format/u);
    assert.match(page, /Authors are NOT permitted to hang any posters on the walls of the venue/u);
    assert.match(page, /https:\/\/neurips\.cc\/Conferences\/2026\/PosterInstructions/u);
    assert.match(page, /mailto:roco-spring-org@googlegroups\.com/u);
    assert.ok(page.indexOf('id="oral-presentations"') < page.indexOf('id="poster-presentations"'));
    assert.match(page, /Submission 10<\/span>[\s\S]*Submission 17<\/span>[\s\S]*Submission 1<\/span>[\s\S]*Submission 6<\/span>[\s\S]*Submission 7<\/span>[\s\S]*Submission 9<\/span>[\s\S]*Submission 13<\/span>[\s\S]*Submission 23<\/span>[\s\S]*Submission 24<\/span>/u);
    for (const forum of [
        "FMtSmCxOFk",
        "YG4vxor9aA",
        "zuRXHI62cn",
        "vbGUvUXidK",
        "ShsYQK3k8d",
        "gNwQB6jE0Z",
        "2hM9uf3sw6",
        "tG2S5yNu2a",
        "YDHZ5C9kc5"
    ]) {
        assert.match(page, new RegExp(`https://openreview\\.net/forum\\?id=${forum}`, "u"), forum);
    }
    assert.match(leaderboard, /gNwQB6jE0Z/u);
    assert.match(leaderboard, /tG2S5yNu2a/u);
    assert.match(leaderboard, /ShsYQK3k8d/u);
    assert.match(leaderboard, /leaderboard-preview-place-2/u);
    assert.match(leaderboard, /leaderboard-preview-place-3/u);
});

test("generic primary and secondary buttons have polished interaction states", async () => {
    const style = await source("assets/style.css");

    assert.match(style, /\.button:focus-visible\s*\{[\s\S]*?outline: 3px solid/u);
    assert.match(
        style,
        /\.button:hover:not\(:disabled\):not\(\[aria-disabled="true"\]\)\s*\{[\s\S]*?transform: translateY\(-3px\) scale\(1\.025\);/u
    );
    assert.match(style, /\.button\.primary\s*\{[\s\S]*?box-shadow:/u);
    assert.match(style, /\.button\.primary:hover[\s\S]*?box-shadow:/u);
    assert.match(style, /\.button\.secondary\s*\{[\s\S]*?box-shadow:/u);
    assert.match(style, /\.button\.secondary:hover[\s\S]*?box-shadow:/u);
    assert.match(style, /\.button\.compact\s*\{[\s\S]*?min-height: 40px;/u);
});

test("participation calls to action have a rainbow invitation ring and navigation tabs animate", async () => {
    const index = await source("index.html");
    const participate = await source("participate.html");
    const registration = await source("team-registration.html");
    const chrome = await source("assets/site-chrome.html");
    const style = await source("assets/style.css");

    assert.match(index, /class="button primary" href="evaluation\.html#winners">Final results<\/a>/u);
    assert.match(index, /class="button secondary participate-cta" href="participate\.html"/u);
    assert.match(participate, /class="button primary compact participate-cta"/u);
    assert.match(registration, /class="button primary form-submit participate-cta"/u);
    assert.match(chrome, /<nav id="site-nav" class="nav"/u);
    assert.match(style, /\.button\.participate-cta::before\s*\{[\s\S]*?linear-gradient/u);
    assert.match(style, /\.button\.participate-cta:hover[\s\S]*?::before[\s\S]*?participate-ring-flow/u);
    assert.match(style, /@keyframes participate-ring-flow/u);
    assert.match(style, /\.nav a::after\s*\{[\s\S]*?transform: scaleX\(0\.2\);/u);
    assert.match(style, /\.nav a:hover::after[\s\S]*?transform: scaleX\(1\);/u);
});

test("OpenReview submission calls to action are branded, safe, and present at all paper entry points", async () => {
    const openReviewUrl = "https://openreview.net/group?id=NeurIPS.cc/2026/Workshop/RoCo-Spring";
    const index = await source("index.html");
    const participate = await source("participate.html");
    const evaluation = await source("evaluation.html");
    const canonicalCallForPapers = await source("call-for-papers.html");
    const style = await source("assets/style.css");

    const homeActions = index.match(/<div class="hero-actions">[\s\S]*?<\/div>/u)?.[0] ?? "";
    const stepNine = participate.match(
        /<li class="step-card">[\s\S]*?<div class="step-number" aria-hidden="true">9<\/div>[\s\S]*?<\/li>/u
    )?.[0] ?? "";
    const evaluationPapers = evaluation.match(
        /<section class="section" id="call-for-papers">[\s\S]*?<\/section>/u
    )?.[0] ?? "";

    for (const [location, html] of [
        ["home hero", homeActions],
        ["Participate Step 9", stepNine],
        ["Leaderboard paper signpost", evaluationPapers],
        ["Call for Papers", canonicalCallForPapers]
    ]) {
        assert.match(html, /class="button openreview"/u, location);
        assert.ok(html.includes(`href="${openReviewUrl}"`), location);
        assert.match(html, /target="_blank" rel="noopener noreferrer"/u, location);
        assert.match(
            html,
            /<span class="openreview-wordmark">OpenReview<\/span>\s*<span>Archive<\/span>/u,
            location
        );
    }

    assert.match(canonicalCallForPapers, /<div class="eyebrow">Call for Papers<\/div>/u);
    assert.match(canonicalCallForPapers, /<section class="section" id="reproducibility">/u);
    assert.doesNotMatch(evaluation, /id="reproducibility"/u);
    assert.match(style, /\.button\.openreview\s*\{[\s\S]*?background: #8c1b13;/u);
    assert.match(style, /\.button\.openreview:hover[^{]*\{[\s\S]*?background: #7d1803;/u);
    assert.match(style, /\.openreview-wordmark\s*\{[\s\S]*?font-family: "Noto Sans", sans-serif;/u);
    await assert.doesNotReject(access(path.join(ROOT, "assets/fonts/noto-sans-latin.woff2")));
});

test("registration page includes the exact introduction and required controls", async () => {
    const html = (await source("team-registration.html")).replace(/\s+/gu, " ");
    assert.ok(html.includes("The RoCo-Spring challenge has concluded. Existing teams can sign in to review their registration. The form below remains the historical registration record: the person completing a registration must be one of the team members listed below, and at least one competition track and one team member are required."));
    assert.match(html, /Register a new team/u);
    assert.match(html, /Sign in to an existing team/u);
    assert.match(html, /id="add-registration-member"/u);
    assert.match(html, /id="add-edit-member"/u);
    assert.match(html, /No fixed<\/strong> member limit/u);
    assert.doesNotMatch(html, /10 (?:members maximum|max)|up to 10 members|teammates up to 10/u);
    assert.match(html, /I confirm that the person submitting this registration is one of the team members listed above, and I understand that the team name, team ID, and selected tracks will appear on the public leaderboard\./u);
    assert.match(html, /Member names and contact details remain private\./u);
});

test("registration page documents regional access and preloads global security verification", async () => {
    const html = (await source("team-registration.html")).replace(/\s+/gu, " ");
    assert.match(
        html,
        /class="portal-region-notice" role="note">\s*<strong>Regional access notice:<\/strong> Registration and sign-in rely on Google services\. Registration uses Google's official <code>www\.recaptcha\.net<\/code> endpoint for regions where <code>www\.google\.com<\/code> is unavailable, and browser privacy extensions must allow this endpoint\. If Google services remain inaccessible in your region, use a trusted VPN where permitted, then reload this page before registering or signing in\.\s*<\/p>/u
    );
    assert.ok(
        html.indexOf("Team Registration and Account")
        < html.indexOf("Regional access notice:")
    );
    const enterpriseLoader = 'src="https://www.recaptcha.net/recaptcha/enterprise.js?render=explicit"';
    assert.ok(html.includes(enterpriseLoader));
    assert.ok(html.indexOf(enterpriseLoader) < html.indexOf('src="assets/team-registration.js"'));
});

test("registration success includes an initially hidden spam-folder reminder", async () => {
    const html = (await source("team-registration.html")).replace(/\s+/gu, " ");
    assert.match(
        html,
        /id="registration-spam-notice" role="note" hidden><strong>Check your spam or junk folder\.<\/strong> The team-registration email contains your temporary password and sign-in instructions\./u
    );
});

test("public Firebase configuration and regional App Check setup are exact", async () => {
    const config = await source("assets/firebase-config.js");
    for (const expected of [
        "AIzaSyA4Qrg-9o6jA8chu-s3PDks4yfnH_A3mcE",
        "roco-spring-registration-2026.firebaseapp.com",
        "roco-spring-registration-2026",
        "roco-spring-registration-2026.firebasestorage.app",
        "149052181991",
        "1:149052181991:web:291a3915eb3b5bbd6fc142",
        "6LfSN1UtAAAAAOCXmwtsu_brRvLWPnwlHixppEZz",
        "europe-west3",
        "ReCaptchaEnterpriseProvider",
        "isTokenAutoRefreshEnabled: true",
        "browserSessionPersistence"
    ]) {
        assert.ok(config.includes(expected), expected);
    }
});

test("frontend contains no direct account creation, direct Firestore, or persistent local storage", async () => {
    const javascript = `${await source("assets/firebase-config.js")}\n${await source("assets/team-registration.js")}`;
    assert.doesNotMatch(javascript, /createUserWithEmailAndPassword/u);
    assert.doesNotMatch(javascript, /firebase-firestore|from\s+["'][^"']*firestore/u);
    assert.doesNotMatch(javascript, /\blocalStorage\b/u);
    assert.match(javascript, /crypto\.subtle\.digest\("SHA-256"/u);
    assert.match(javascript, /timeout:\s*REGISTER_TEAM_TIMEOUT_MS/u);
    assert.match(javascript, /REGISTER_TEAM_TIMEOUT_MS\s*=\s*75000/u);
});

test("production deployment disables public Auth signup/deletion and verifies email/password login", async () => {
    const identityConfig = await source("scripts/configure-identity-platform.mjs");
    const packageConfig = JSON.parse(await source("package.json"));

    assert.match(identityConfig, /client\.permissions\.disabledUserSignup/u);
    assert.match(identityConfig, /disabledUserSignup:\s*true/u);
    assert.match(identityConfig, /client\.permissions\.disabledUserDeletion/u);
    assert.match(identityConfig, /disabledUserDeletion:\s*true/u);
    assert.match(identityConfig, /emailPrivacyConfig\.enableImprovedEmailPrivacy/u);
    assert.match(identityConfig, /enableImprovedEmailPrivacy:\s*true/u);
    assert.match(identityConfig, /signIn\.email\.enabled/u);
    assert.match(identityConfig, /signIn\.email\.passwordRequired/u);
    assert.match(identityConfig, /roco-spring-registration-2026/u);
    assert.match(identityConfig, /"x-goog-user-project":\s*PROJECT_ID/u);
    assert.match(packageConfig.scripts["deploy:production"], /identity:configure/u);
    assert.match(packageConfig.scripts["deploy:production"], /deploy:firebase/u);
    assert.match(packageConfig.scripts["deploy:production"], /function-secrets:configure/u);
    assert.match(packageConfig.scripts["deploy:production"], /release:source/u);
    assert.match(packageConfig.scripts["deploy:production"], /release:push/u);
    assert.match(packageConfig.scripts["deploy:production"], /release:publication/u);
    assert.match(packageConfig.scripts["deploy:production"], /backend:smoke/u);
    assert.match(packageConfig.scripts["deploy:production"], /backend:appcheck-ci-smoke/u);
    assert.equal(
        packageConfig.scripts["backend:appcheck-smoke"],
        "node scripts/verify-live-app-check.mjs"
    );
});

test("every production callable declares the required region, CORS allowlist, and App Check", async () => {
    const functionsIndex = await source("functions/src/index.ts");
    const functionsConfig = await source("functions/src/config.ts");
    for (const name of [
        "registerTeam",
        "getMyTeam",
        "updateMyTeam",
        "completeInitialPasswordChange",
        "refreshLeaderboard"
    ]) {
        const declaration = functionsIndex.match(
            new RegExp(`export const ${name} = onCall\\(([\\s\\S]*?)\\n\\);`, "u")
        )?.[1] ?? "";
        assert.match(declaration, /region:\s*REGION/u, name);
        assert.match(declaration, /cors:\s*callableCors/u, name);
        assert.match(declaration, /enforceAppCheck:\s*true/u, name);
        if (name === "registerTeam") {
            assert.match(declaration, /timeoutSeconds:\s*60/u, name);
        }
        if (name === "updateMyTeam") {
            assert.match(declaration, /timeoutSeconds:\s*60/u, name);
        }
    }
    assert.match(
        functionsConfig,
        /REGISTRATION_LEASE_MS\s*=\s*2\s*\*\s*60\s*\*\s*1_000/u
    );
});

test("citation BibTeX appears verbatim in its required context", async () => {
    const participate = await source("participate.html");
    const tasks = await source("tasks-data.html");
    const ptlflow = String.raw`@misc{morimitsu2021ptlflow,
  author = {Henrique Morimitsu},
  title = {PyTorch Lightning Optical Flow},
  year = {2021},
  publisher = {GitHub},
  journal = {GitHub repository},
  howpublished = {\url{https://github.com/hmorimitsu/ptlflow}}
}`;
    const spring = String.raw`@inproceedings{mehl2023spring,
    title={Spring: A High-Resolution High-Detail Dataset and Benchmark for Scene Flow, Optical Flow and Stereo},
    author={Mehl, Lukas and Schmalfuss, Jenny and Jahedi, Azin and Nalivayko, Yaroslava and Bruhn, Andr{\'e}s},
    booktitle={Proc. IEEE/CVF Conference on Computer Vision and Pattern Recognition (CVPR)},
    pages={4981--4991},
    year={2023}
}`;
    const robustSpring = String.raw`@inproceedings{oei2026robustspring,
    title={RobustSpring: Benchmarking Robustness to Image Corruptions for Optical Flow, Scene Flow and Stereo},
    author={Oei, Victor and Schmalfuss, Jenny and Mehl, Lukas and Bartsch, Madlen and Agnihotri, Shashank and Keuper, Margret and Bulling, Andreas and Bruhn, Andres},
    booktitle={Proc. International Conference on Learning Representations (ICLR)},
    year={2026}
}`;
    const flowBench = String.raw`@article{
agnihotri2025flowbench,
title={FlowBench: Benchmarking Optical Flow Estimation Methods for Reliability and Generalization},
author={Shashank Agnihotri and Julian Yuya Caspary and Luca Schwarz and Xinyan Gao and Jenny Schmalfuss and Andres Bruhn and Margret Keuper},
journal={Transactions on Machine Learning Research},
issn={2835-8856},
year={2025},
url={https://openreview.net/forum?id=Kh4bj6YDNm},
note={}
}`;
    assert.ok(participate.includes(ptlflow));
    assert.ok(tasks.includes(spring));
    assert.ok(tasks.includes(robustSpring));
    assert.ok(tasks.includes(flowBench));
    assert.match(tasks, /57[\s\S]{0,80}model checkpoints/u);
    assert.match(tasks, /23[\s\S]{0,80}common corruptions/u);
    assert.match(tasks, /data-copy-target="citation-flowbench"/u);
    assert.match(tasks, /https:\/\/openreview\.net\/forum\?id=Kh4bj6YDNm/u);
});

test("citation blocks use semantic code and accessible native copy buttons", async () => {
    for (const file of ["participate.html", "tasks-data.html"]) {
        const html = await source(file);
        assert.match(html, /<pre[^>]*>\s*<code/u, file);
        assert.match(html, /<button[^>]*(?:data-copy-citation|data-copy-target)/u, file);
        assert.match(html, /aria-live="polite"/u, file);
        assert.match(html, /assets\/citations\.js/u, file);
    }
});

test("private Firestore data is denied to every client", async () => {
    const rules = await source("firestore.rules");
    assert.match(rules, /match \/\{document=\*\*\}/u);
    assert.match(rules, /allow read, write: if false;/u);
    assert.doesNotMatch(rules, /if true/u);
});

test("OAuth bootstrap requests only the required narrow scopes", async () => {
    const bootstrap = await source("scripts/bootstrap-google-oauth.mjs");
    const scopes = [...bootstrap.matchAll(/https:\/\/www\.googleapis\.com\/auth\/[a-z.]+/gu)].map((match) => match[0]);
    assert.deepEqual([...new Set(scopes)].sort(), [
        "https://www.googleapis.com/auth/drive.file",
        "https://www.googleapis.com/auth/gmail.send"
    ]);
    assert.doesNotMatch(bootstrap, /auth\/drive(?:["'`\s,])/u);
    assert.match(bootstrap, /hasRateLimitSecret\s*=\s*firebaseSecretExists/u);
    assert.match(bootstrap, /if\s*\(!hasRateLimitSecret\)/u);
    assert.match(bootstrap, /Preserving the independent rate-limit HMAC secret/u);
});

test("deployment scripts invoke the pinned Firebase CLI through Node", async () => {
    for (const file of [
        "scripts/firebase-safe.mjs",
        "scripts/bootstrap-google-oauth.mjs",
        "scripts/verify-secret-metadata.mjs"
    ]) {
        const script = await source(file);
        assert.match(script, /firebase-tools/u, file);
        assert.match(script, /firebase\.js/u, file);
        assert.match(script, /spawnSync\(\s*process\.execPath/u, file);
        assert.doesNotMatch(script, /"\.bin"/u, file);
    }
});

test("Firebase deploys use a bounded backend-discovery timeout", async () => {
    const firebaseSafe = await source("scripts/firebase-safe.mjs");
    const firebaseConfig = JSON.parse(await source("firebase.json"));
    assert.match(firebaseSafe, /firebaseArgs\[0\]\s*===\s*["']deploy["']/u);
    assert.match(
        firebaseSafe,
        /environment\.FUNCTIONS_DISCOVERY_TIMEOUT\s*=\s*["']30["']/u
    );
    assert.match(firebaseSafe, /\[firebase,\s*\.\.\.firebaseArgs\]/u);
    assert.deepEqual(firebaseConfig.functions.predeploy, [
        "node \"$RESOURCE_DIR/node_modules/typescript/bin/tsc\" -p \"$RESOURCE_DIR/tsconfig.json\""
    ]);
});

test("Firebase discovery defers the generated Google API client bundle", async () => {
    const googleAuth = await source("functions/src/google-auth.ts");
    assert.doesNotMatch(googleAuth, /^import\s+\{\s*google\s*\}\s+from\s+["']googleapis["']/mu);
    assert.match(googleAuth, /const\s+\{\s*google\s*\}\s*=\s*await\s+import\(["']googleapis["']\)/u);
});
