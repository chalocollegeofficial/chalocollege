"""FAQ answers come from the published page, with explicit answers for product flows."""
from bs4 import BeautifulSoup

STATIC_FAQS = {
    "/": [
        {"question": "How can I compare colleges before applying?", "answer": "Open the college directory and review individual profiles for available course, admission, fee, and placement information. Shortlist options that fit your interests, eligibility, budget, and preferred location, then verify current details with each institution."},
        {"question": "Can I browse colleges without creating an account?", "answer": "Yes. College profiles, admission resources, course guides, and accommodation information are available without a student account. Team sign-in is for authorized staff using the admissions workspace."},
        {"question": "How do I request personal admission guidance?", "answer": "Use the callback form to share your name, phone number, and the course or college you are considering. With your consent, the counseling team can contact you to discuss your questions and application steps."},
        {"question": "Can I also find a PG or hostel?", "answer": "Yes. Open Find a PG to explore available student accommodation information. Confirm current availability, rent, deposits, safety arrangements, and the rental agreement with the property before booking."},
    ],
    "/contact": [
        {"question": "What information should I include in a counseling enquiry?", "answer": "Share your name, a phone number, your course or college interests, and the question you need help with. You can include an email address if you prefer. Avoid sending sensitive identity or financial documents through the enquiry form."},
        {"question": "What happens after I submit the form?", "answer": "Your enquiry is recorded for the admissions team, who can use the contact details and consent you supplied to discuss your question. Official institutions remain the source for final eligibility, deadlines, fees, and admission decisions."},
    ],
    "/register-pg": [
        {"question": "What do I need to register a PG or hostel?", "answer": "Provide the property name, complete address, city, monthly rent, room and amenity details, and a contact name and phone number. Explain rent inclusions, deposits, and house rules clearly."},
        {"question": "Will my property be published immediately?", "answer": "No. A submission enters the review queue. Approved submissions become draft property pages so an editor can check the details before publishing them."},
        {"question": "Will my private contact details appear in the public submission?", "answer": "The registration contact details are recorded for the team to review your property submission. They are not automatically included in the generated public property page."},
    ],
    "/emi-calculator": [
        {"question": "How is the estimated monthly EMI calculated?", "answer": "The calculator uses the loan amount, annual interest rate converted into a monthly rate, and the number of monthly repayments. A zero-interest estimate divides the principal by the repayment months."},
        {"question": "Does the estimate include every education-loan cost?", "answer": "No. The estimate excludes moratorium interest, processing charges, insurance, and lender-specific repayment conditions. Ask the lender for the complete repayment schedule and total borrowing cost."},
    ],
    "/colleges": [
        {"question": "How can I narrow down the college directory?", "answer": "Use the search field to find a college name, course, or location mentioned in the published profiles. Open a profile to review its detailed course and admission information."},
        {"question": "Which details should I confirm with a college?", "answer": "Verify current eligibility, total fees, recognition or affiliation, admission deadlines, course delivery, and any placement claims with the institution's official admissions team and published sources."},
    ],
    "/get-pg": [
        {"question": "Are listed rents and rooms always available?", "answer": "Room availability and rent can change. Confirm the current room type, monthly rent, deposits, inclusions, and move-in date with the property before paying."},
        {"question": "What should I check before booking student accommodation?", "answer": "Verify the address, request a visit or live viewing, read the rental agreement and refund terms, and ask about safety arrangements, utilities, food, travel time, and house rules."},
    ],
}


def faqs_from_body(path, html, fallback):
    if path in STATIC_FAQS:
        return STATIC_FAQS[path]
    soup = BeautifulSoup(html, "html.parser")
    items = []
    for heading in soup.find_all(["h2", "h3"]):
        topic = heading.get_text(" ", strip=True).rstrip(":?")
        if not topic or len(topic) > 200 or any(word in topic.lower() for word in ("related", "more colleges", "need guidance", "explore more")):
            continue
        paragraph = heading.find_next("p")
        if paragraph is None:
            continue
        answer = paragraph.get_text(" ", strip=True)
        if len(answer.split()) < 14:
            continue
        question = topic + "?" if topic.lower().startswith(("how ", "what ", "why ", "when ", "where ", "can ", "do ", "is ", "are ")) else f"What should I know about {topic[0].lower() + topic[1:]}?"
        if question not in {item["question"] for item in items}:
            items.append({"question": question, "answer": answer[:1400]})
        if len(items) == 3:
            break
    if len(items) < 2:
        items.extend(item for item in fallback if item["question"] not in {existing["question"] for existing in items})
    return items[:3]
