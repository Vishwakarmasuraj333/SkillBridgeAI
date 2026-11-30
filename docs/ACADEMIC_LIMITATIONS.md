# Academic Limitations & Ethical Considerations

1. **Synthetic Fixture vs. Real-World Generalization:** The repository ships with a 30-row synthetic fixture for offline reproducibility and CI testing. Real-world precision/recall requires training on an external labeled corpus such as EMSCAD (`--dataset`).
2. **ATS Score Estimation Bias:** No external tool can replicate proprietary employer ATS filtering rules. SkillBridge AI separates deterministic formatting checks from AI narrative feedback and explicitly informs users that scores are advisory estimates.
3. **LLM Grounding & Hallucination Risk:** Although prompts instruct Gemini/OpenAI not to invent employers or metrics and responses are validated against Zod schemas, users must review generated cover letters and resume edits before submission.
4. **GitHub Portfolio Limitations:** Repository metrics (files, tests, CI workflows, README length) indicate engineering hygiene, not absolute developer competence or code runtime correctness.
5. **Job Risk False Positives/Negatives:** Legitimate startups with brief postings or missing company profiles may receive elevated risk signals; conversely, sophisticated scams mimicking corporate language may score low. Human domain verification remains mandatory.
