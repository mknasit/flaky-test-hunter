export default async function* jsonReporter(events) {
  for await (const { type, data } of events) {
    if (type !== "test:pass" && type !== "test:fail") continue;
    const failure = data.details?.error;
    const assertion = failure?.cause ?? failure;
    yield JSON.stringify({
      name: data.name,
      passed: type === "test:pass",
      ...(assertion && {
        message: assertion.message,
        expected: assertion.expected,
        actual: assertion.actual,
      }),
    }) + "\n";
  }
}
