import { parseLog } from "./parseLog";

describe("parseLog", () => {
  it.each([
    [' {"id":12345678901234567890} ', { id: 12345678901234567890n }],
    ["false", false],
    ["0", 0],
    ["null", null],
    ['""', ""],
    ['"level=info"', "level=info"],
    ['[null,{"msg":"ok"}]', [null, { msg: "ok" }]],
  ] as const)("keeps JSON precedence for %s", (text, data) => {
    expect(parseLog(text)).toEqual({ format: "JSON", data });
  });

  it.each([
    ["{level:'info', status:0xC8,}", "JSON5", { level: "info", status: 200 }],
    [
      "// first line\n{\n user: {name: 'Ada'},\n tags: ['red',],\n}",
      "JSON5",
      { user: { name: "Ada" }, tags: ["red"] },
    ],
    ["/* note */ [1, 2,]", "JSON5", [1, 2]],
    ["level: warn", "YAML", { level: "warn" }],
    ["k8s.io/namespace: default", "YAML", { "k8s.io/namespace": "default" }],
    ["नमस्ते: विश्व", "YAML", { नमस्ते: "विश्व" }],
    [
      "%YAML 1.2\n---\nenabled: yes\ncount: 010",
      "YAML",
      { enabled: "yes", count: 10 },
    ],
    ["error:\n  name: Timeout", "YAML", { error: { name: "Timeout" } }],
    ["error: true\nmsg: retry", "YAML", { error: true, msg: "retry" }],
    ["msg: |\n  at home\n  at work\n", "YAML", { msg: "at home\nat work\n" }],
    [
      "lastError: {code: 503, msg: retry}",
      "YAML",
      { lastError: { code: 503, msg: "retry" } },
    ],
    [
      "{level: warn, user: {name: Ada}}",
      "YAML",
      { level: "warn", user: { name: "Ada" } },
    ],
    ["- null\n- ok", "YAML", [null, "ok"]],
    ["[red, blue]", "YAML", ["red", "blue"]],
    [
      "# deployment\n---\nlevel: info\nuser:\n  name: Ada\n  id: 12345678901234567890\nmsg: |\n  first\n  second\n",
      "YAML",
      {
        level: "info",
        user: { name: "Ada", id: 12345678901234567890n },
        msg: "first\nsecond\n",
      },
    ],
    [
      "items:\n  - ok: true\n    status: 201\n  - ok: false\n    status: 403",
      "YAML",
      {
        items: [
          { ok: true, status: 201 },
          { ok: false, status: 403 },
        ],
      },
    ],
    ["user.id = 42", "TOML", { user: { id: 42 } }],
    ['user={name="Ada", id=3}', "TOML", { user: { name: "Ada", id: 3 } }],
    ["items=[1, 2]", "TOML", { items: [1, 2] }],
    [
      '[user]\nid=9223372036854775807\nmsg = """\nfirst\nsecond"""',
      "TOML",
      {
        user: {
          id: 9223372036854775807n,
          msg: "first\nsecond",
        },
      },
    ],
    ['level="info"\nready=true', "TOML", { level: "info", ready: true }],
    [
      '  level=warn msg="slow query" duration=014ms user.id=00042  ',
      "logfmt",
      {
        level: "warn",
        msg: "slow query",
        duration: "014ms",
        "user.id": "00042",
      },
    ],
    [
      'level=info\tmsg="a \\"quote\\" \\\\ ok\\nnext"\nurl=https://a.test?q=v empty=',
      "logfmt",
      {
        level: "info",
        msg: 'a "quote" \\ ok\nnext',
        url: "https://a.test?q=v",
        empty: "",
      },
    ],
    ["msg= level=info", "logfmt", { msg: "", level: "info" }],
    [
      "level=info peer=[2001:db8::1]:443 msg=connected",
      "logfmt",
      { level: "info", peer: "[2001:db8::1]:443", msg: "connected" },
    ],
    ["peer=[2001:db8::1]:443", "logfmt", { peer: "[2001:db8::1]:443" }],
    ["flags=[2,4,8]", "TOML", { flags: [2, 4, 8] }],
    ["msg=can't", "logfmt", { msg: "can't" }],
    ["msg='literal'", "TOML", { msg: "literal" }],
    ['msg = "time 23:59:60Z"', "TOML", { msg: "time 23:59:60Z" }],
  ] as const)("parses %s as %s", (text, format, data) => {
    expect(parseLog(text)).toEqual({ format, data });
  });

  it.each([
    "k8s.io/namespace",
    "नमस्ते",
    "cafe\u0301",
    "process:pid",
    "$trace",
    "region+az",
  ])("detects the logfmt key %s regardless of field order", (key) => {
    const expected = {
      format: "logfmt",
      data: { [key]: "abc", level: "info" },
    };
    expect(parseLog(key + "=abc level=info")).toEqual(expected);
    expect(parseLog("level=info " + key + "=abc")).toEqual(expected);
  });

  it("allows implicit nulls in flow mappings when YAML is selected explicitly", () => {
    const text = "{level: info, result: {code: 200, error: }}";
    expect(parseLog(text)).toEqual({ format: "Text", data: text });
    expect(parseLog(text, "YAML")).toEqual({
      format: "YAML",
      data: { level: "info", result: { code: 200, error: null } },
    });
    expect(parseLog("{missing}", "YAML")).toEqual({
      format: "YAML",
      data: { missing: null },
    });
  });

  it("preserves TOML times to nanoseconds, or the source without Temporal", () => {
    const text =
      "[user]\nbirth = 1985-04-12\nat = 12:34:56.123456789\nupdated = 2026-02-28T15:23:01.123456+05:30";
    if (!("Temporal" in globalThis)) {
      expect(parseLog(text)).toEqual({ format: "Text", data: text });
      return;
    }
    expect(parseLog(text)).toEqual({
      format: "TOML",
      data: {
        user: {
          birth: "1985-04-12",
          at: "12:34:56.123456789",
          updated: "2026-02-28T15:23:01.123456+05:30",
        },
      },
    });
  });

  it("keeps dates readable on browsers without Temporal", () => {
    vi.stubGlobal("Temporal", undefined);
    try {
      for (const text of [
        "timestamp = 2026-02-28T15:23:01.123456Z",
        'timestamp=2026-03-04\nlevel="error"',
      ]) {
        expect(parseLog(text)).toEqual({ format: "Text", data: text });
      }
      expect(parseLog("id = 42")).toEqual({ format: "TOML", data: { id: 42 } });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("does not interpret a YAML 1.1 document with YAML 1.2 rules", () => {
    const text = "%YAML 1.1\n---\nenabled: yes\ncount: 010";
    expect(parseLog(text)).toEqual({ format: "Text", data: text });
    expect(parseLog(text, "YAML")).toEqual({ format: "Text", data: text });
  });

  it.each([
    "FATAL",
    "PANIC",
    "CRITICAL",
    "CRIT",
    "Error",
    "ERR",
    "warning",
    "WARN",
    "INFO",
    "NOTICE",
    "debug",
    "TRACE",
  ])("keeps a %s prefix and its ticket number in plain text", (level) => {
    const text = level + ": DB down #31";
    expect(parseLog(text)).toEqual({ format: "Text", data: text });
    expect(parseLog(text, "YAML")).toEqual({
      format: "YAML",
      data: { [level]: "DB down" },
    });
  });

  it("can override an ambiguous format, or view the exact source", () => {
    const text = "  count=42  ";
    expect(parseLog(text)).toEqual({ format: "logfmt", data: { count: "42" } });
    expect(parseLog(text, "TOML")).toEqual({
      format: "TOML",
      data: { count: 42 },
    });
    expect(parseLog(text, "Text")).toEqual({ format: "Text", data: text });
    expect(parseLog(text, "JSON")).toEqual({ format: "Text", data: text });
    expect(parseLog("[INFO]", "YAML")).toEqual({
      format: "YAML",
      data: ["INFO"],
    });
    expect(parseLog("Error: timeout", "YAML")).toEqual({
      format: "YAML",
      data: { Error: "timeout" },
    });
    expect(parseLog("TypeError: invalid #42", "YAML")).toEqual({
      format: "YAML",
      data: { TypeError: "invalid" },
    });
    expect(parseLog("true", "logfmt").format).toBe("Text");
    expect(parseLog("flags=[2,4,8] ctx={ok} label='raw'", "logfmt")).toEqual({
      format: "logfmt",
      data: { flags: "[2,4,8]", ctx: "{ok}", label: "'raw'" },
    });
    expect(parseLog("cfg={items=[1,2}", "logfmt")).toEqual({
      format: "logfmt",
      data: { cfg: "{items=[1,2}" },
    });
  });

  it.each([
    "",
    "  ",
    "does not parse",
    "2026-06-02 12:45:15 INFO hello",
    "Error: timeout",
    "Error: timeout\n  at run (app.js:42:1)",
    "TypeError: invalid #42",
    "RangeError: out of range",
    "java.lang.NullPointerException: missing order",
    "TypeError: bad\n    at run (app.js:42:1)",
    "Failure: timeout\n  at run (app.js:42:1)",
    "WARN: disk full",
    "https://example.com/?foo=1",
    "https://example.com/path=1",
    "/api/v1?q=search",
    "example.com/path?q=search",
    "#flag=true",
    "//flag=true",
    "[INFO]",
    "[INFO] try again",
    "failed request: /app",
    "at run:42",
    "hello foo=bar",
    "{broken}",
    "{bad: }",
    '{"msg":',
    "{key: value, missing}",
    "{level: warn",
    "level: [broken",
    "level: warn\nlevel: info",
    "[config]\nkey = [1,",
    "items=[1,",
    "items=[[1]",
    "cfg={items=[1,2}",
    "flags=[{a=1]",
    "settings={label='broken}",
    "flags=['unfinished]",
    'level="info"\nitems=[1,',
    "level=info\nitems={a={b=1}",
    'level="info"\nlabel=\'unfinished',
    "label='unfinished",
    "timestamp = 2026-02-29",
    "timestamp = 2016-12-31T23:59:60Z",
    "time = 23:59:60.123",
    "x = NaN",
    "value = inf",
    "{id: 9007199254740993}",
    "{a: NaN}",
    "a: !app 21",
    "a: !!binary SGVsbG8=",
    "a: &a [*a]",
    "a: &a foo\nb: *a",
    "a: 1\n---\nb: 2",
    "# comment",
    'msg="oops',
    'a=1 msg="hi"junk',
    'msg="\\q"',
    "a=1 stray",
    "level=a level=b",
    "broken = ",
    "<event>unrecognized</event>",
    "foo,bar,baz",
  ])("falls back to the full original text for %j", (text) => {
    expect(parseLog(text)).toEqual({ format: "Text", data: text });
  });

  it.each([
    "__proto__=x constructor=y",
    "__proto__: x\nconstructor: y",
    "__proto__ = 'x'\nconstructor = 'y'",
    "{__proto__: 'x', constructor: 'y'}",
  ])("keeps prototype-like keys as own properties for %s", (text) => {
    const { data } = parseLog(text);
    expect(Object.getPrototypeOf(data)).toBe(Object.prototype);
    expect(data).toEqual({ ["__proto__"]: "x", constructor: "y" });
  });

  it("limits the work done on non-JSON input without truncating records", () => {
    const huge = "x".repeat(256 * 1024);
    const json = JSON.stringify({ msg: huge });
    expect(parseLog(json)).toEqual({ format: "JSON", data: { msg: huge } });
    const punctuation = "[".repeat(500);
    expect(parseLog('msg: "' + punctuation + '"')).toEqual({
      format: "YAML",
      data: { msg: punctuation },
    });
    for (const text of [
      "msg=" + huge,
      "a: " + "[".repeat(150) + "ok" + "]".repeat(150),
      "a = " + "[".repeat(100) + "0" + "]".repeat(100),
      "items=" + "[".repeat(65) + "0" + "]".repeat(65),
      "{a:" + "[".repeat(100) + "0" + "]".repeat(100) + "}",
      "list: [" + "x,".repeat(10_001) + "]",
    ]) {
      expect(parseLog(text)).toEqual({ format: "Text", data: text });
    }
  });
});
