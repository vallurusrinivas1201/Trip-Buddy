from typing import List, Dict, Any

SEED_DOCUMENTS: List[Dict[str, Any]] = [
    # KERALA
    {
        "title": "Kerala Backwaters & Houseboat Guide",
        "destination": "Kerala",
        "category": "attraction",
        "source_url": "https://www.keralatourism.org/destination/backwaters",
        "chunk_text": "The backwaters of Alleppey (Alappuzha) feature an intricate network of serene canals, lagoons, and Vembanad Lake. Traditional Kettuvallam houseboats equipped with modern bedrooms, living decks, and dedicated onboard chefs offer day and overnight cruises. Sunset boat rides around Punnamada Lake and Kumarakom bird sanctuary provide great birdwatching. Average deluxe 1-bedroom houseboat costs ₹7,000 - ₹12,000 per night including freshly prepared meals like Karimeen Pollichathu.",
        "metadata": {"best_season": "October to March", "typical_cost": "₹7000-12000"}
    },
    {
        "title": "Munnar Tea Plantations & Eravikulam National Park",
        "destination": "Kerala",
        "category": "activity",
        "source_url": "https://www.keralatourism.org/destination/munnar",
        "chunk_text": "Munnar sits at 1,600m altitude in the Western Ghats, famous for sprawling green tea plantations, cool mountain climate, and waterfalls. Eravikulam National Park is home to the endangered Nilgiri Tahr mountain goat. Other highlights include Mattupetty Dam boating, KDHP Tea Museum, and Top Station viewpoint. Entry fee to national park is ₹200 per adult. Morning plantation walks and tea factory tasting sessions are popular budget-friendly activities.",
        "metadata": {"altitude": "1600m", "entry_fee": "₹200"}
    },
    {
        "title": "Kerala Culinary Delights & Local Dining",
        "destination": "Kerala",
        "category": "food",
        "source_url": "https://www.keralatourism.org/kerala-food",
        "chunk_text": "Kerala cuisine emphasizes coconut, curry leaves, mustard seeds, and fragrant Malabar spices. Key culinary staples include fluffy Appam with creamy vegetable or chicken stew (Ishtu), traditional multi-dish Kerala Sadya served on a fresh banana leaf, spicy Karimeen Pollichathu (pearl spot fish baked in banana leaf), Puttu with black chickpea Kadala curry, and Kozhikode Dum Biryani. Average local restaurant meal costs ₹150 - ₹400 per person.",
        "metadata": {"dishes": ["Appam", "Sadya", "Karimeen Pollichathu", "Malabar Biryani"], "price_range": "₹150-400"}
    },
    # GOA
    {
        "title": "North Goa Beaches & Heritage Architecture",
        "destination": "Goa",
        "category": "attraction",
        "source_url": "https://goatourism.gov.in/destinations/beaches",
        "chunk_text": "North Goa features famous beaches including Calangute, Baga, and Anjuna, along with historical Portuguese colonial fortifications such as 17th-century Fort Aguada and Chapora Fort overlooking Vagator. Watersports including parasailing, jet skiing, and banana boat rides are widely available. Scooter and bike rentals (₹350 - ₹500/day) offer the most flexible and economical transportation for beach hopping.",
        "metadata": {"activities": ["Watersports", "Fort sightseeing", "Scooter rental"]}
    },
    {
        "title": "Goan Coastal Cuisine & Beach Shacks",
        "category": "food",
        "destination": "Goa",
        "source_url": "https://goatourism.gov.in/culture-heritage/cuisine",
        "chunk_text": "Goan cuisine is a vibrant blend of Konkani coastal culinary traditions and Portuguese heritage. Signature dishes include Goan Fish Curry with steamed rice, spicy Prawn Balchão, Pork Vindaloo, Mushroom Xacuti, and traditional multi-layered coconut egg pudding Bebinca. Beach shacks serve freshly caught kingfish, crabs, and butter-garlic calamari with meal costs typically ₹300 - ₹700 per person.",
        "metadata": {"top_dishes": ["Goan Fish Curry", "Prawn Balchão", "Bebinca"]}
    },
    # MANALI
    {
        "title": "Solang Valley & Rohtang Pass Adventures",
        "destination": "Manali",
        "category": "activity",
        "source_url": "https://himachaltourism.gov.in/destination/manali",
        "chunk_text": "Solang Valley, located 14 km from Manali, is the epicenter for adventure sports in Himachal Pradesh, offering paragliding, zorbing, and quad biking in summer, and skiing in winter. The iconic Atal Tunnel connects Solang to Lahaul Valley (Sissu waterfall). Rohtang Pass (3,978m) provides majestic panoramic glacier views. An online Himachal Tourism permit is mandatory for Rohtang access.",
        "metadata": {"permit_required": True, "activities": ["Paragliding", "Skiing", "Atal Tunnel"]}
    },
    {
        "title": "Old Manali Cafes & Cultural Walk",
        "destination": "Manali",
        "category": "food",
        "source_url": "https://himachaltourism.gov.in/culture",
        "chunk_text": "Old Manali boasts relaxed riverside cafes surrounded by apple orchards and deodar cedar forests. Cultural landmarks include the pagoda-style 16th-century wooden Hadimba Temple and Vashisht hot water sulphur springs. Local cuisine highlights Siddu (traditional steamed sourdough bread stuffed with spiced poppy seeds or walnuts and eaten with melted ghee), fresh Himalayan trout fish, and seabuckthorn tea.",
        "metadata": {"local_food": ["Siddu", "Trout fish", "Hadimba Temple"]}
    },
    # RAJASTHAN
    {
        "title": "Jaipur Royal Heritage: Amber Fort & City Palace",
        "destination": "Rajasthan",
        "category": "attraction",
        "source_url": "https://www.tourism.rajasthan.gov.in/jaipur.html",
        "chunk_text": "The Pink City of Jaipur features UNESCO World Heritage monuments including Amber Fort with its intricate Sheesh Mahal (Mirror Palace), Hawa Mahal (Palace of Winds), and Jantar Mantar royal observatory. Composite entry tickets (₹100 for Indian nationals, ₹500 for foreign travelers) provide access to multiple monuments. Visiting early morning between 8 AM and 11 AM helps beat the desert midday heat.",
        "metadata": {"monuments": ["Amber Fort", "Hawa Mahal", "Jantar Mantar"]}
    },
    {
        "title": "Authentic Rajasthani Thali & Street Treats",
        "destination": "Rajasthan",
        "category": "food",
        "source_url": "https://www.tourism.rajasthan.gov.in/cuisine.html",
        "chunk_text": "Rajasthani food is designed to withstand desert conditions, featuring dishes prepared with clarified butter (desi ghee), milk, and gram flour. Traditional Rajasthani Thali includes Dal Baati Churma, Ker Sangri (desert bean curry), Gatte ki Sabzi, and fiery Laal Maas for non-vegetarians. Famous snacks include crisp Pyaaz Kachori and sweet Ghevar. Average thali costs ₹350 - ₹650 per person.",
        "metadata": {"specialties": ["Dal Baati Churma", "Pyaaz Kachori", "Ghevar"]}
    },
    # HYDERABAD
    {
        "title": "Charminar Heritage & Golconda Fort Sound & Light",
        "destination": "Hyderabad",
        "category": "attraction",
        "source_url": "https://tourism.telangana.gov.in/package/hyderabadheritagetour",
        "chunk_text": "Hyderabad balances historical grandeur with modern technological hubs. Key heritage monuments include the 1591 Charminar overlooking bustling Laad Bazaar bangle markets, Chowmahalla Palace with vintage royal carriages, and Golconda Fort featuring acoustic whispering galleries and nightly Sound & Light shows (₹140 per ticket). Entry tickets to ASI heritage monuments range between ₹25 and ₹50.",
        "metadata": {"monuments": ["Charminar", "Golconda Fort", "Chowmahalla"]}
    },
    {
        "title": "Nizami Cuisine & Famous Hyderabadi Biryani",
        "destination": "Hyderabad",
        "category": "food",
        "source_url": "https://tourism.telangana.gov.in/cuisine",
        "chunk_text": "Hyderabadi cuisine is internationally celebrated for its slow-cooked Hyderabadi Dum Biryani (prepared in sealed handis with saffron, marinated meat/vegetables, and basmati rice), Mirchi ka Salan, and seasonal Haleem. Historical cafes like Nimrah near Charminar serve sweet Irani Chai paired with buttery Osmania biscuits. Average authentic biryani meal costs ₹200 - ₹450 per person.",
        "metadata": {"food": ["Hyderabadi Dum Biryani", "Mirchi ka Salan", "Irani Chai"]}
    },
    # DELHI
    {
        "title": "Delhi Historic Triangle & Mughal Architecture",
        "destination": "Delhi",
        "category": "attraction",
        "source_url": "https://delhitourism.gov.in/delhitourism/tourist_place/monuments.jsp",
        "chunk_text": "Delhi's historic heritage spans centuries of Mughal and imperial architecture. Highlights include the towering Qutub Minar, red sandstone Humayun's Tomb (the architectural precursor to the Taj Mahal), the imposing Red Fort (Lal Qila), and Kartavya Path leading to India Gate. The Delhi Metro provides fast, direct, air-conditioned transit between major monument clusters with smart cards saving time.",
        "metadata": {"monuments": ["Qutub Minar", "Humayuns Tomb", "Red Fort", "India Gate"]}
    },
    {
        "title": "Old Delhi Chandni Chowk Food Trail",
        "destination": "Delhi",
        "category": "food",
        "source_url": "https://delhitourism.gov.in/delhitourism/food_beverages.jsp",
        "chunk_text": "Chandni Chowk in Old Delhi offers an unparalleled culinary walking trail through narrow winding medieval lanes. Historic food legends include Paranthe Wali Gali serving fried stuffed breads with pumpkin sabzi, sweet lassi and thick Rabri-Jalebi at Old Famous Jalebi Wala, Sita Ram Diwan Chand Chole Bhature, and rich Mughal kebabs near Jama Masjid. E-rickshaws provide easy navigation.",
        "metadata": {"specialties": ["Paranthe Wali Gali", "Jalebi", "Chole Bhature", "Kebabs"]}
    },
    # OOTY
    {
        "title": "Nilgiri Mountain Railway Toy Train & Botanical Gardens",
        "destination": "Ooty",
        "category": "attraction",
        "source_url": "https://www.tamilnadutourism.tn.gov.in/destinations/ooty",
        "chunk_text": "Ooty (Udhagamandalam) in the Nilgiri Hills features the UNESCO World Heritage Nilgiri Mountain Railway toy train operating on a scenic rack-and-pinion track from Mettupalayam. Major attractions include the 55-acre Government Botanical Garden established in 1848, Doddabetta Peak (2,637m) with sweeping views of the Nilgiris, and serene Ooty Lake boating. Weather remains pleasant throughout the year with cool evenings.",
        "metadata": {"highlights": ["Toy Train", "Botanical Gardens", "Doddabetta Peak"]}
    },
    # BENGALURU
    {
        "title": "Garden City & Craft Breweries of Bangalore",
        "destination": "Bengaluru",
        "category": "activity",
        "source_url": "https://karnatakatourism.org/tourist-place/bengaluru/",
        "chunk_text": "Bengaluru, known as India's Garden City, blends lush public green spaces like Lalbagh Botanical Garden (featuring a historic 1889 glass house) and Cubbon Park with a thriving microbrewery and craft beer scene in Indiranagar and Koramangala. Traditional breakfast spots like Vidyarthi Bhavan in Gandhi Bazaar and CTR Malleshwaram serve legendary crispy benne masala dosas and filter coffee.",
        "metadata": {"attractions": ["Lalbagh", "Cubbon Park", "Microbreweries", "Vidyarthi Bhavan"]}
    }
]
