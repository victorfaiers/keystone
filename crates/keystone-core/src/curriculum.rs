//! Versioned GCSE + Cambridge National curriculum catalogue.
//!
//! The catalogue is data, so it compiles into both native and WebAssembly
//! builds. Subject ids are stable and are stored in profiles, cards and notes.

use serde::{Deserialize, Serialize};
use std::sync::OnceLock;

pub const CURRICULUM_VERSION: u32 = 1;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct Subject {
    pub id: String,
    pub name: String,
    pub short_name: String,
    pub category: String,
    pub icon: String,
    pub color: String,
    pub spec: String,
    pub qualification: String,
    pub is_core: bool,
    pub tiered: bool,
    pub topics: Vec<String>,
}

fn s(
    id: &str,
    name: &str,
    short_name: &str,
    category: &str,
    icon: &str,
    color: &str,
    spec: &str,
    qualification: &str,
    is_core: bool,
    tiered: bool,
    topics: &[&str],
) -> Subject {
    Subject {
        id: id.into(),
        name: name.into(),
        short_name: short_name.into(),
        category: category.into(),
        icon: icon.into(),
        color: color.into(),
        spec: spec.into(),
        qualification: qualification.into(),
        is_core,
        tiered,
        topics: topics.iter().map(|t| t.to_string()).collect(),
    }
}

pub const CORE_CATEGORY: &str = "Core";

/// Build the complete catalogue: core first, then every option group.
fn build_catalog() -> Vec<Subject> {
    let gcse = "GCSE";
    vec![
        // ------------------------------ Core ------------------------------
        s("english-language", "English Language", "English Lang", CORE_CATEGORY, "book-open", "#E07A5F",
          "AQA 8700 · Edexcel 1EN0 · OCR J351", gcse, true, false,
          &["Paper 1: fiction reading and descriptive writing", "Paper 2: non-fiction reading and transactional writing",
            "Language analysis: words, phrases and sentences", "Structure and whole-text analysis", "Comparing texts and synthesis",
            "Spoken language endorsement", "Grammar, punctuation and spelling"]),
        s("english-literature", "English Literature", "English Lit", CORE_CATEGORY, "feather", "#C26D8A",
          "AQA 8702 · Edexcel 1ET0 · OCR J352", gcse, true, false,
          &["Shakespeare", "The 19th-century novel", "Modern prose or drama", "Poetry anthology cluster",
            "Unseen poetry", "Context and critical ideas", "Quoting and essay planning"]),
        s("mathematics", "Mathematics", "Maths", CORE_CATEGORY, "calculator", "#3D7EA6",
          "AQA 8300 · Edexcel 1MA1 · OCR J560", gcse, true, true,
          &["Number", "Algebra", "Ratio, proportion and rates of change", "Geometry and measures", "Probability",
            "Statistics", "Problem solving and reasoning"]),
        s("combined-science", "Combined Science", "Combined Sci", CORE_CATEGORY, "flask-conical", "#2A9D8F",
          "AQA Trilogy 8464 · Edexcel 1SC0 · OCR J250/J260", gcse, true, true,
          &["Biology: cells and organisation", "Biology: bioenergetics and homeostasis", "Chemistry: atomic structure and bonding",
            "Chemistry: quantitative and chemical changes", "Physics: energy and electricity", "Physics: forces and waves",
            "Required practicals", "Working scientifically"]),
        s("biology", "Biology", "Biology", CORE_CATEGORY, "dna", "#2A9D8F",
          "AQA 8461 · Edexcel 1BI0 · OCR J247", gcse, true, true,
          &["Cell biology", "Organisation and the digestive system", "Infection and response", "Bioenergetics",
            "Homeostasis and response", "Inheritance, variation and evolution", "Ecology and required practicals"]),
        s("chemistry", "Chemistry", "Chemistry", CORE_CATEGORY, "flask-conical", "#4F8A5B",
          "AQA 8462 · Edexcel 1CH0 · OCR J248", gcse, true, true,
          &["Atomic structure and the periodic table", "Bonding, structure and properties", "Quantitative chemistry",
            "Chemical changes and electrolysis", "Energy changes and rates of reaction", "Organic chemistry",
            "Chemical analysis and chemistry of the atmosphere"]),
        s("physics", "Physics", "Physics", CORE_CATEGORY, "atom", "#5B6CBF",
          "AQA 8463 · Edexcel 1PH0 · OCR J249", gcse, true, true,
          &["Energy", "Electricity", "Particle model of matter", "Atomic structure", "Forces", "Waves and magnetism",
            "Space physics and required practicals"]),

        // -------------------- Humanities & Social Sciences --------------------
        s("history", "History", "History", "Humanities & Social Sciences", "landmark", "#B5651D",
          "AQA 8145 · Edexcel 1HI0 · OCR J411", gcse, false, false,
          &["Period study", "Thematic study", "British depth study", "Historical environment", "Source utility and interpretation",
            "Explain, analyse and evaluate questions", "Essay planning"]),
        s("geography", "Geography", "Geography", "Humanities & Social Sciences", "globe", "#2F8F6B",
          "AQA 8035 · Edexcel 1GB0 · OCR J384", gcse, false, false,
          &["Physical landscapes in the UK", "Rivers and coasts", "Weather hazards and climate change", "Ecosystems and tropical rainforests",
            "Urban issues and challenges", "The changing economic world", "Resource management and fieldwork"]),
        s("religious-studies", "Religious Studies", "RS", "Humanities & Social Sciences", "sparkles", "#9C6ADE",
          "AQA 8062 · Edexcel 1RB0 · OCR J625", gcse, false, false,
          &["Beliefs and teachings of a major religion", "Practices and festivals", "Relationships and families", "Religion and life",
            "Peace and conflict", "Crime and punishment", "Human rights and social justice"]),
        s("citizenship-studies", "Citizenship Studies", "Citizenship", "Humanities & Social Sciences", "scale", "#3D7EA6",
          "AQA 8100 · Edexcel 1CS0 · OCR J270", gcse, false, false,
          &["Life in modern Britain", "Rights and responsibilities", "Politics and participation", "Parliament and government",
            "The legal system", "Citizenship action", "Identities and communities"]),
        s("ancient-history", "Ancient History", "Ancient History", "Humanities & Social Sciences", "scroll", "#C08A3E",
          "OCR J198", gcse, false, false,
          &["Ancient Greece and Persia", "Alexander the Great", "The foundations of Rome", "Roman depth study",
            "Ancient sources and interpretations", "Causes and consequences"]),
        s("classical-civilisation", "Classical Civilisation", "Classical Civ", "Humanities & Social Sciences", "building-2", "#B08968",
          "OCR J199", gcse, false, false,
          &["Myth and religion", "The Homeric world", "Roman city life", "War and warfare", "Classical literature and culture",
            "Ancient sources and values"]),
        s("sociology", "Sociology", "Sociology", "Humanities & Social Sciences", "users", "#D9779B",
          "AQA 8192 · Eduqas", gcse, false, false,
          &["The sociological approach", "Families", "Education", "Crime and deviance", "Social stratification",
            "Research methods", "Key sociologists and debates"]),
        s("psychology", "Psychology", "Psychology", "Humanities & Social Sciences", "brain", "#8E6BBF",
          "AQA 8182 · Edexcel 1PS0 · OCR J203", gcse, false, false,
          &["Memory", "Perception", "Development", "Research methods", "The brain and neuropsychology",
            "Psychological problems", "Social influence"]),

        // ------------------------------ Languages ------------------------------
        s("french", "French", "French", "Languages", "languages", "#4C6FBF",
          "AQA 8658 · Edexcel 1FR0 · OCR J730", gcse, false, false,
          &["Identity and family", "Local area and holidays", "School and education", "Free time and media",
            "Future plans and work", "Global issues", "Grammar: tenses and structures"]),
        s("spanish", "Spanish", "Spanish", "Languages", "languages", "#D98E32",
          "AQA 8698 · Edexcel 1SP0 · OCR J732", gcse, false, false,
          &["Identity and family", "Local area and holidays", "School and education", "Free time and media",
            "Future plans and work", "Global issues", "Grammar: tenses and structures"]),
        s("german", "German", "German", "Languages", "languages", "#6B7280",
          "AQA 8668 · Edexcel 1GN0 · OCR J731", gcse, false, false,
          &["Identity and family", "Local area and holidays", "School and education", "Free time and media",
            "Future plans and work", "Global issues", "Grammar: cases and word order"]),
        s("latin", "Latin", "Latin", "Languages", "scroll", "#8B5E3C",
          "OCR J282", gcse, false, false,
          &["Latin vocabulary", "Noun cases and declensions", "Verb tenses and endings", "Adjectives and agreement",
            "Particibles and subjunctives", "Roman culture and mythology", "Translation and comprehension"]),
        s("mandarin-chinese", "Mandarin Chinese", "Mandarin", "Languages", "languages", "#C0392B",
          "AQA 8673 · Edexcel 1CN0", gcse, false, false,
          &["Identity and family", "Hobbies and free time", "School life", "Food, health and holidays",
            "Characters and tones", "Sentence patterns", "Translation and writing"]),
        s("italian", "Italian", "Italian", "Languages", "languages", "#2E8B57",
          "AQA 8633 · Edexcel 1IN0", gcse, false, false,
          &["Identity and family", "Local area and holidays", "School and education", "Free time and media",
            "Future plans and work", "Global issues", "Grammar: tenses and structures"]),
        s("polish", "Polish", "Polish", "Languages", "languages", "#B0413E",
          "AQA 8688 · Edexcel 1PL0", gcse, false, false,
          &["Identity and family", "Local area and holidays", "School and education", "Free time and media",
            "Future plans and work", "Grammar: cases and verbs", "Translation and writing"]),
        s("urdu", "Urdu", "Urdu", "Languages", "languages", "#1F8A70",
          "AQA 8648 · Edexcel 1UR0", gcse, false, false,
          &["Identity and family", "Local area and holidays", "School and education", "Free time and media",
            "Future plans and work", "Grammar and script", "Translation and writing"]),
        s("arabic", "Arabic", "Arabic", "Languages", "languages", "#3E7C59",
          "AQA 8677 · Edexcel 1AA0", gcse, false, false,
          &["Identity and family", "Local area and holidays", "School and education", "Free time and media",
            "Future plans and work", "Grammar and script", "Translation and writing"]),

        // -------------------- Computing, Business & Maths --------------------
        s("computer-science", "Computer Science", "Computer Science", "Computing, Business & Maths", "cpu", "#2F6F8F",
          "OCR J277 · AQA 8525 · Edexcel 1CP2", gcse, false, false,
          &["Computer systems and CPU", "Memory and storage", "Computer networks and security", "Systems software and ethics",
            "Algorithms", "Programming fundamentals", "Boolean logic and data representation"]),
        s("business", "Business", "Business", "Computing, Business & Maths", "briefcase", "#B5651D",
          "AQA 8132 · Edexcel 1BS0 · OCR J204", gcse, false, false,
          &["Business activity and enterprise", "Marketing mix", "Finance and cash flow", "Operations management",
            "Human resources", "Business growth and objectives", "Exam calculations and case studies"]),
        s("economics", "Economics", "Economics", "Computing, Business & Maths", "trending-up", "#3C8D5A",
          "AQA 8136 · Edexcel 1EC0 · OCR J205", gcse, false, false,
          &["Economic foundations", "Resource allocation and markets", "How prices are determined", "Production, costs and revenue",
            "The national economy", "International trade and globalisation", "Exam calculations and analysis"]),
        s("statistics", "Statistics", "Statistics", "Computing, Business & Maths", "chart-column", "#4F6D9A",
          "AQA 8382 · Edexcel 1ST0 · OCR J540", gcse, false, false,
          &["Data collection and sampling", "Summarising data", "Presenting data", "Probability",
            "Correlation and regression", "Distributions", "Interpreting statistical claims"]),
        s("astronomy", "Astronomy", "Astronomy", "Computing, Business & Maths", "telescope", "#3B4A8C",
          "Edexcel 1AS0", gcse, false, false,
          &["Earth, Moon and Sun", "The Solar System", "Stars and galaxies", "Observing the sky",
            "Cosmology and redshift", "Naked-eye and telescopic observation", "Data and calculations"]),
        s("further-maths", "Further Mathematics", "Further Maths", "Computing, Business & Maths", "trending-up", "#6B4FA3",
          "AQA 8365 · Level 2 Certificate", gcse, false, false,
          &["Number and algebra", "Functions and graphs", "Calculus", "Matrices and transformations",
            "Geometry and trigonometry", "Probability and statistics", "Proof and reasoning"]),

        // --------------------- Creative & Performing Arts ---------------------
        s("art-fine-art", "Art & Design: Fine Art", "Fine Art", "Creative & Performing Arts", "palette", "#D9777F",
          "Eduqas C651QS · AQA 8202 · Edexcel 1FA0", gcse, false, false,
          &["Portfolio development", "Recording ideas and observations", "Experimenting with media", "Artist research and annotation",
            "Refining and presenting outcomes", "Externally set assignment", "Assessment objectives"]),
        s("art-graphic-communication", "Art & Design: Graphic Communication", "Graphic Design", "Creative & Performing Arts", "pen-tool", "#C2477A",
          "Eduqas C654QS · AQA 8203 · OCR J172", gcse, false, false,
          &["Graphic communication areas: advertising, illustration, typography and packaging", "Researching designers and visual sources",
            "Recording ideas, thumbnails and annotations", "Experimenting with media, print and digital processes", "Refining and presenting outcomes",
            "Externally set assignment and 10-hour outcome", "Assessment objectives AO1–AO4"]),
        s("art-3d-design", "Art & Design: 3D Design", "3D Design", "Creative & Performing Arts", "box", "#B0658C",
          "Eduqas C655QS · AQA 8205 · OCR J175", gcse, false, false,
          &["Three-dimensional design areas: architecture, sculpture, product and interior design", "Researching designers, makers and cultures",
            "Recording ideas, models and annotations", "Experimenting with materials, techniques and processes", "Refining and presenting a 3D outcome",
            "Externally set assignment and 10-hour outcome", "Assessment objectives AO1–AO4"]),
        s("art-photography", "Art & Design: Photography", "Photography", "Creative & Performing Arts", "camera", "#7B6FA8",
          "Eduqas C656QS · AQA 8206 · Edexcel 1PY0", gcse, false, false,
          &["Camera settings and composition", "Recording observations", "Editing and developing images", "Photographer research",
            "Portfolio development", "Externally set assignment", "Assessment objectives"]),
        s("art-textiles", "Art & Design: Textiles", "Textiles", "Creative & Performing Arts", "shirt", "#D48C9C",
          "Eduqas C653QS · AQA 8204 · Edexcel 1TE0", gcse, false, false,
          &["Textile techniques and materials", "Recording ideas and observations", "Experimenting with processes", "Designer research",
            "Refining and presenting outcomes", "Externally set assignment", "Assessment objectives"]),
        s("media-studies", "Media Studies", "Media Studies", "Creative & Performing Arts", "megaphone", "#C45A4E",
          "AQA 8572 · Eduqas C680QS", gcse, false, false,
          &["Media language", "Media representations", "Media industries", "Media audiences",
            "Close study products", "Theoretical framework", "Creating a media product"]),
        s("film-studies", "Film Studies", "Film Studies", "Creative & Performing Arts", "clapperboard", "#5D5A8C",
          "Eduqas C670QS", gcse, false, false,
          &["Film language and mise-en-scène", "Genre and narrative", "Representation in film", "Film industries and audiences",
            "Global and contemporary film", "US film history", "Production and evaluation"]),
        s("music", "Music", "Music", "Creative & Performing Arts", "music", "#8C5BB0",
          "AQA 8271 · Edexcel 1MU0 · OCR J536", gcse, false, false,
          &["Listening and appraising", "Musical elements and theory", "Set works and genres", "Performance solo and ensemble",
            "Composition techniques", "World and traditional music", "Dictation and score reading"]),
        s("drama", "Drama", "Drama", "Creative & Performing Arts", "drama", "#C26A4A",
          "AQA 8261 · Edexcel 1DR0 · Eduqas C690QS", gcse, false, false,
          &["Devising theatre", "Performing extracts", "Interpreting theatre", "Theatre roles and staging",
            "Practitioners and styles", "Live theatre evaluation", "Written exam technique"]),
        s("dance", "Dance", "Dance", "Creative & Performing Arts", "person-standing", "#D65A8A",
          "AQA 8236 · Edexcel 1DN0", gcse, false, false,
          &["Performance skills", "Choreography", "Dance appreciation", "Set phrases and technical skills",
            "Safe practice and warm-up", "Professional works", "Written analysis"]),

        // -------------------- Design, Technology & Sport --------------------
        s("design-technology", "Design & Technology", "Design & Tech", "Design, Technology & Sport", "wrench", "#C28B3C",
          "AQA 8552 · Edexcel 1DT0 · OCR J310", gcse, false, false,
          &["Design theory and the design process", "Materials and their properties", "Manufacturing processes",
            "Mechanical systems and mechanisms", "Electronic and programmable systems", "Non-examined assessment (NEA)",
            "Evaluating and testing"]),
        s("food-prep-nutrition", "Food Preparation & Nutrition", "Food Prep", "Design, Technology & Sport", "utensils", "#C76D4A",
          "AQA 8585 · Edexcel 1FO0 · OCR J309", gcse, false, false,
          &["Macronutrients and micronutrients", "Energy and dietary needs", "Food science and cooking methods",
            "Food safety and hygiene", "Food provenance and sustainability", "Food preparation assessment (NEA)", "Exam technique"]),
        s("engineering", "Engineering", "Engineering", "Design, Technology & Sport", "cog", "#6B7A8F",
          "AQA 8852 · Eduqas", gcse, false, false,
          &["Engineering materials and properties", "Design communication and CAD", "Manufacturing processes",
            "Mechanical and electrical systems", "Testing and quality control", "Solving engineering problems", "NEA project"]),
        s("physical-education", "Physical Education", "PE", "Design, Technology & Sport", "dumbbell", "#2E8B6E",
          "AQA 8582 · Edexcel 1PE0 · OCR J587", gcse, false, false,
          &["Applied anatomy and physiology", "Movement analysis", "Physical training", "Sports psychology",
            "Socio-cultural influences", "Health, fitness and wellbeing", "Practical performance and analysis"]),

        // -------------------------- Cambridge Nationals --------------------------
        s("cambridge-national-it", "Cambridge National in IT", "Cambridge IT", "Cambridge Nationals", "laptop", "#2F6F8F",
          "OCR J836 · Level 1/2", "Cambridge National", false, false,
          &["IT in modern society and cyber security", "Data and information", "Networks and cloud storage",
            "Project planning and prototyping", "Designing and creating an IT solution", "Testing and evaluating",
            "Legal, ethical and security considerations"]),
        s("cambridge-national-imedia", "Cambridge National in Creative iMedia", "Creative iMedia", "Cambridge Nationals", "clapperboard", "#C45A4E",
          "OCR J834 · Level 1/2", "Cambridge National", false, false,
          &["Media industry and products", "Client briefs and target audiences", "Pre-production planning",
            "Creating visual and audio media", "Digital graphics", "Reviewing and refining products", "Portfolio evidence"]),
        s("cambridge-national-enterprise-marketing", "Cambridge National in Enterprise & Marketing", "Enterprise & Marketing", "Cambridge Nationals", "store", "#B5651D",
          "OCR J837 · Level 1/2", "Cambridge National", false, false,
          &["Enterprise and entrepreneurship", "Market research and segmentation", "Customer profiles",
            "The marketing mix", "Business finance and costs", "Branding and the pitch", "Enterprise proposal coursework"]),
        s("cambridge-national-health-social-care", "Cambridge National in Health & Social Care", "Health & Social Care", "Cambridge Nationals", "heart-pulse", "#C75B7A",
          "OCR J835 · Level 1/2", "Cambridge National", false, false,
          &["Health and wellbeing", "Human growth and development across life stages", "Care values and person-centred care",
            "Communication in care settings", "Safeguarding and safety", "Barriers to accessing care", "Supporting individuals coursework"]),
        s("cambridge-national-sport-science", "Cambridge National in Sport Science", "Sport Science", "Cambridge Nationals", "trophy", "#2E8B6E",
          "OCR J828 · Level 1/2", "Cambridge National", false, false,
          &["Body systems and energy", "Components of fitness", "Fitness testing and training methods",
            "Principles of training", "Injury prevention and warm-up", "Sports psychology and performance",
            "Reducing injury risk coursework"]),
        s("cambridge-national-engineering", "Cambridge National in Engineering Design", "Engineering (CN)", "Cambridge Nationals", "factory", "#6B7A8F",
          "OCR J822 · Level 1/2", "Cambridge National", false, false,
          &["Engineering materials and processes", "Reading engineering drawings", "CAD and CAM",
            "Design specification and requirements", "Manufacturing and testing a product", "Health and safety in the workshop",
            "Design and make coursework"]),
    ]
}

static CATALOG: OnceLock<Vec<Subject>> = OnceLock::new();

/// The complete catalogue, built once and shared by every caller.
pub fn catalog_ref() -> &'static [Subject] {
    CATALOG.get_or_init(build_catalog).as_slice()
}

/// Complete catalogue: core first, then every option group.
/// Clones the cached entries so existing callers keep an owned `Vec`.
pub fn catalog() -> Vec<Subject> {
    catalog_ref().to_vec()
}

/// Borrow one subject from the cached catalogue without cloning it.
pub fn subject_ref(id: &str) -> Option<&'static Subject> {
    catalog_ref().iter().find(|s| s.id == id)
}

pub fn subject(id: &str) -> Option<Subject> {
    subject_ref(id).cloned()
}

pub fn is_option_subject(id: &str) -> bool {
    catalog_ref().iter().any(|s| s.id == id && !s.is_core)
}

pub fn all_option_ids() -> Vec<String> {
    catalog_ref().iter().filter(|s| !s.is_core).map(|s| s.id.clone()).collect()
}

pub fn subject_name(id: &str) -> String {
    subject_ref(id).map(|s| s.name.clone()).unwrap_or_else(|| "General".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn catalogue_ids_are_unique_and_complete() {
        let cat = catalog();
        let mut ids = HashSet::new();
        for s in &cat {
            assert!(ids.insert(s.id.clone()), "duplicate id {}", s.id);
            assert!(s.topics.len() >= 5, "{} needs topics", s.id);
            assert!(!s.name.is_empty() && !s.spec.is_empty());
        }
        let core: Vec<_> = cat.iter().filter(|s| s.is_core).map(|s| s.id.as_str()).collect();
        assert_eq!(core.len(), 7);
        assert!(cat.iter().any(|s| s.id == "cambridge-national-it"));
        assert!(cat.iter().filter(|s| !s.is_core).count() >= 40);
        assert!(is_option_subject("cambridge-national-imedia"));
        assert!(is_option_subject("further-maths"));
        assert!(!is_option_subject("mathematics"));
    }
}
