"use client";

import { useRef, useState, type FormEvent } from "react";
import { api, errorMessage } from "@/lib/api";
import type { ContentPage, Faq } from "@/lib/types";
import { Modal } from "./Modal";
import { useWorkspace } from "./WorkspaceProvider";
import { CollegeProfileFields, readCollegeProfile } from "./CollegeProfileFields";
import { CONTENT_TYPES, contentTypeLabel } from "./content-types";
import { DiscoveryFields, readDiscoveryFields } from "./DiscoveryFields";

export function PageEditor({
  page,
  onClose,
  onSaved,
  initialKind = "page",
  allowedKinds,
}: {
  page: ContentPage | null;
  onClose: () => void;
  onSaved: (saved: ContentPage) => void;
  initialKind?: string;
  allowedKinds?: string[];
}) {
  const { user } = useWorkspace();
  const [body, setBody] = useState(page?.body_html || "<p></p>");
  const [faqs, setFaqs] = useState<Faq[]>(page?.faqs || []);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [kind, setKind] = useState(page?.kind || initialKind);
  const editorRef = useRef<HTMLDivElement>(null);
  const [initialHtml] = useState(body);
  const canPublish = user.capabilities.includes("content.publish");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = {
      path: form.get("path"),
      kind: form.get("kind"),
      heading: form.get("heading"),
      title: form.get("title"),
      description: form.get("description"),
      body_html: editorRef.current?.innerHTML || body,
      faqs,
      author: form.get("author") || "",
      reviewed_by: form.get("reviewed_by") || "",
      reviewed_at: form.get("reviewed_at") || null,
      source_urls: String(form.get("source_urls") || "")
        .split("\n")
        .map((value) => value.trim())
        .filter(Boolean),
      indexable: form.get("indexable") === "on",
    };
    if (canPublish) payload.published = form.get("published") === "on";
    try {
      if (kind === "college") payload.college_data = readCollegeProfile(form, page?.college_data);
      if (["exam", "scholarship"].includes(kind)) payload.discovery_data = readDiscoveryFields(kind, form);
      const saved = await api<ContentPage>(page ? `cms/pages/${page.id}/` : "cms/pages/", {
        method: page ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      onSaved(saved);
      onClose();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setPending(false);
    }
  }
  function format(command: string, value?: string) {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    if (editorRef.current) setBody(editorRef.current.innerHTML);
  }
  return (
    <Modal
      title={page ? "Edit page" : "Create a content page"}
      onClose={onClose}
      wide
    >
      <form onSubmit={save}>
        {page?.canonical_path && <p className="notice">Public URL: <a href={page.canonical_path} target="_blank" rel="noreferrer">{page.canonical_path}</a>. The source record path keeps earlier imports and references connected.</p>}
        <div className="form-grid">
          <label>
            Page heading
            <input
              name="heading"
              defaultValue={page?.heading}
              required
              maxLength={300}
            />
          </label>
          <label>
            {page?.canonical_path ? "Source record path" : "URL path"}
            <input
              name="path"
              defaultValue={page?.path || "/"}
              readOnly={!!page?.canonical_path}
              required
              maxLength={600}
            />
          </label>
          <div>
            <label htmlFor="page-content-type">Content type</label>
            <select id="page-content-type" name="kind" value={kind} onChange={event => setKind(event.target.value)}>
              {!CONTENT_TYPES[kind] && <option value={kind}>{contentTypeLabel(kind)}</option>}
              {Object.entries(CONTENT_TYPES).filter(([value]) => !allowedKinds || allowedKinds.includes(value)).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
          <label>
            Author
            <input name="author" defaultValue={page?.author} maxLength={150} />
          </label>
        </div>
        <label>
          Search title
          <input
            name="title"
            defaultValue={page?.title}
            required
            maxLength={200}
          />
        </label>
        <label>
          Search description
          <textarea
            name="description"
            defaultValue={page?.description}
            rows={2}
            maxLength={400}
          />
        </label>
        {["exam", "scholarship"].includes(kind) && <DiscoveryFields kind={kind} page={page} />}
        {kind === "college" ? <CollegeProfileFields data={page?.college_data} /> : <>
        <label id="content-editor-label">Page content</label>
        <div className="rich-editor">
          <div
            className="editor-toolbar"
            role="toolbar"
            aria-label="Content formatting"
          >
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => format("bold")}
              aria-label="Bold"
            >
              <strong>B</strong>
            </button>
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => format("italic")}
              aria-label="Italic"
            >
              <em>I</em>
            </button>
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => format("formatBlock", "h2")}
            >
              Heading
            </button>
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => format("formatBlock", "p")}
            >
              Paragraph
            </button>
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => format("insertUnorderedList")}
            >
              List
            </button>
          </div>
          <div
            ref={editorRef}
            className="rich-editor-body article-body"
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline="true"
            aria-labelledby="content-editor-label"
            dangerouslySetInnerHTML={{ __html: initialHtml }}
            onInput={(event) => setBody(event.currentTarget.innerHTML)}
          />
        </div>
        </>}
        <section className="faq-editor">
          <h3>Page FAQs</h3>
          {kind === "college" && <p className="small-note">Location, course and fee questions are generated from the college profile. Additional questions entered here also appear on the college page.</p>}
          <p className="muted">
            Answer real questions about this page. FAQs are visible to readers;
            FAQ rich results have been retired by Google.
          </p>
          {faqs.map((faq, index) => (
            <div className="faq-editor-row" key={index}>
              <label>
                Question {index + 1}
                <input
                  value={faq.question}
                  required
                  onChange={(event) =>
                    setFaqs((values) =>
                      values.map((item, i) =>
                        i === index
                          ? { ...item, question: event.target.value }
                          : item,
                      ),
                    )
                  }
                />
              </label>
              <label>
                Answer
                <textarea
                  value={faq.answer}
                  required
                  rows={2}
                  onChange={(event) =>
                    setFaqs((values) =>
                      values.map((item, i) =>
                        i === index
                          ? { ...item, answer: event.target.value }
                          : item,
                      ),
                    )
                  }
                />
              </label>
              <button
                type="button"
                className="text-link danger"
                onClick={() =>
                  setFaqs((values) => values.filter((_, i) => i !== index))
                }
              >
                Remove question
              </button>
            </div>
          ))}
          <button
            type="button"
            className="button button-outline button-small"
            onClick={() =>
              setFaqs((values) => [...values, { question: "", answer: "" }])
            }
          >
            Add a question
          </button>
        </section>
        <div className="form-grid">
          <label>
            Reviewed by
            <input name="reviewed_by" defaultValue={page?.reviewed_by} />
          </label>
          <label>
            Verified on
            <input
              name="reviewed_at"
              type="date"
              defaultValue={page?.reviewed_at || ""}
            />
          </label>
        </div>
        <label>
          Authoritative sources{" "}
          <span className="muted">(one URL per line)</span>
          <textarea
            name="source_urls"
            rows={3}
            defaultValue={page?.source_urls.join("\n")}
          />
        </label>
        <p className="small-note">
          Only mark information verified after checking its sources. Missing
          institution facts should remain unclaimed.
        </p>
        <div className="publish-options">
          <label className="checkbox-label">
            <input
              type="checkbox"
              name="indexable"
              defaultChecked={page?.indexable ?? true}
            />
            Allow search indexing
          </label>
          {canPublish && (
            <label className="checkbox-label">
              <input
                name="published"
                type="checkbox"
                defaultChecked={page?.published ?? false}
              />
              Published
            </label>
          )}
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="button" disabled={pending}>
          {pending ? "Saving…" : "Save content"}
        </button>
      </form>
    </Modal>
  );
}
