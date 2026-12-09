# Test Agent Instructions

Read the parent `../Agent.md` and `../README.md` before adding or changing tests.

- Use the test framework already configured by the application; do not add a second framework without a clear need.
- Prefer deterministic tests with isolated fixtures and clearly labelled fictional sample data.
- Cover citizen incident submission, required-field validation, optional attachments, responder authorization, public-data privacy, status/priority updates, and resource assignment integrity.
- Test that concurrent or repeated allocation cannot leave a resource assigned to incompatible active assignments.
- Test public shelter and safety-information views without asserting fabricated real-world facts.
- Keep tests independent of live external emergency services, maps, or dispatch systems.
- Report commands actually executed and their results; do not imply unrun tests passed.
