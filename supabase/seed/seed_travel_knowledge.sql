-- ====================================================================
-- AI Travel Agent (Trip Buddy) - Seed Travel Knowledge Base
-- Migration/Seed: seed_travel_knowledge.sql
-- Description: Grounded travel data for Kerala, Goa, Manali, Rajasthan,
--              Hyderabad, Delhi, Ooty, and Bengaluru.
-- ====================================================================

INSERT INTO public.travel_documents (title, source_url, destination, category, metadata) VALUES
-- KERALA
('Kerala Backwaters & Houseboat Guide', 'https://www.keralatourism.org/destination/backwaters', 'Kerala', 'attraction', 
 jsonb_build_object(
   'best_season', 'September to March',
   'average_cost', '₹7000 - ₹14000 per night for deluxe houseboat with meals',
   'highlights', jsonb_build_array('Alleppey punnamada lake', 'Kumarakom bird sanctuary', 'Vembanad lake cruise'),
   'tips', 'Book government approved DTPC houseboats to avoid overcharging; sunset cruises provide best photography.'
 )),

('Kerala Culinary Delights & Local Dining', 'https://www.keralatourism.org/kerala-food', 'Kerala', 'food',
 jsonb_build_object(
   'dishes', jsonb_build_array('Appam with Ishtu', 'Kerala Sadya on banana leaf', 'Karimeen Pollichathu', 'Malabar Biryani', 'Puttu and Kadala curry'),
   'price_range', '₹150 to ₹600 per meal',
   'vegetarian_friendly', true,
   'recommendations', 'Paragon Restaurant in Kozhikode/Kochi for authentic seafood and Malabar biryani; local toddy shops for spice lovers.'
 )),

('Munnar Tea Plantations & Eravikulam National Park', 'https://www.keralatourism.org/destination/munnar', 'Kerala', 'activity',
 jsonb_build_object(
   'altitude', '1600m above sea level',
   'key_attractions', jsonb_build_array('Eravikulam National Park (Nilgiri Tahr)', 'Mattupetty Dam', 'Tea Museum', 'Top Station viewpoint'),
   'estimated_cost', 'Entry fee ₹200 per adult, guided plantation walk ₹300',
   'safety', 'Mountain roads have sharp hairpins, travel before dense fog sets in by 5 PM.'
 )),

-- GOA
('North Goa Beaches & Heritage Architecture', 'https://goatourism.gov.in/destinations/beaches', 'Goa', 'attraction',
 jsonb_build_object(
   'locations', jsonb_build_array('Anjuna beach & flea market', 'Vagator Chapora fort', 'Fontainhas Latin Quarter Panaji', 'Basilica of Bom Jesus Old Goa'),
   'average_cost', 'Heritage entry ₹50, scooter rental ₹350 - ₹500/day',
   'best_time', 'November to February'
 )),

('Goan Coastal Cuisine & Beach Shacks', 'https://goatourism.gov.in/culture-heritage/cuisine', 'Goa', 'food',
 jsonb_build_object(
   'signature_dishes', jsonb_build_array('Goan Fish Curry Thali', 'Pork Vindaloo', 'Prawn Balchao', 'Bebinca dessert', 'Mushroom Xacuti for vegetarians'),
   'pricing', '₹300 - ₹800 per person in beach shacks',
   'dietary_options', 'Rich in vegetarian Portuguese-Goan dishes like Khatkhate stew.'
 )),

-- MANALI & HIMACHAL
('Solang Valley & Rohtang Pass Adventures', 'https://himachaltourism.gov.in/destination/manali', 'Manali', 'activity',
 jsonb_build_object(
   'adventures', jsonb_build_array('Paragliding at Solang Valley', 'Zorbing', 'Snow scooters at Rohtang Pass', 'Atal Tunnel excursion to Sissu'),
   'permits', 'Rohtang Pass permit mandatory online via HP Tourism portal (limited passes daily)',
   'costs', 'Paragliding ₹1500 - ₹3000, Atal tunnel taxi ₹2500 - ₹4000'
 )),

('Old Manali Cafes & Cultural Walk', 'https://himachaltourism.gov.in/culture', 'Manali', 'food',
 jsonb_build_object(
   'culture', jsonb_build_array('Hadimba Temple cedar woods', 'Manu Temple', 'Vashisht hot sulphur springs', 'Old Manali riverside cafes'),
   'cuisines', 'Siddu (steamed Himachali bread stuffed with nuts/poppy seeds), Trout fish, woodfired pizzas',
   'average_cost', '₹250 - ₹500 per meal'
 )),

-- RAJASTHAN (JAIPUR / UDAIPUR)
('Jaipur Royal Heritage: Amber Fort & City Palace', 'https://www.tourism.rajasthan.gov.in/jaipur.html', 'Rajasthan', 'attraction',
 jsonb_build_object(
   'monuments', jsonb_build_array('Amber Fort & Sheesh Mahal', 'Hawa Mahal', 'Jantar Mantar UNESCO observatory', 'City Palace museum'),
   'composite_ticket', 'Composite entry ticket ₹100 for Indian nationals, ₹500 for foreign visitors',
   'tips', 'Early morning visit to Amber Fort avoids desert afternoon heat.'
 )),

('Authentic Rajasthani Thali & Street Treats', 'https://www.tourism.rajasthan.gov.in/cuisine.html', 'Rajasthan', 'food',
 jsonb_build_object(
   'dishes', jsonb_build_array('Dal Baati Churma with pure ghee', 'Gatte ki Sabzi', 'Ker Sangri', 'Laal Maas', 'Pyaaz Kachori at Rawat Mishtan Bhandar'),
   'price_range', 'Thali ₹350 - ₹700, snacks ₹40 - ₹100',
   'vegetarian_friendly', true
 )),

-- HYDERABAD
('Charminar Heritage & Golconda Fort Sound & Light', 'https://tourism.telangana.gov.in/package/hyderabadheritagetour', 'Hyderabad', 'attraction',
 jsonb_build_object(
   'monuments', jsonb_build_array('Charminar & Laad Bazaar bangles', 'Golconda Fort acoustic dome', 'Chowmahalla Palace', 'Qutb Shahi Tombs'),
   'timings', 'Sound & Light show at Golconda Fort 6:30 PM and 7:45 PM',
   'costs', 'Entry ₹25 - ₹100, Sound & Light show ₹140'
 )),

('Nizami Cuisine & Famous Hyderabadi Biryani', 'https://tourism.telangana.gov.in/cuisine', 'Hyderabad', 'food',
 jsonb_build_object(
   'specialties', jsonb_build_array('Hyderabadi Dum Biryani (Kachche Gosht ki Biryani)', 'Mirchi ka Salan', 'Haleem', 'Double ka Meetha', 'Irani Chai with Osmania Biscuits at Nimrah Cafe'),
   'pricing', '₹200 - ₹500 per meal',
   'top_spots', 'Paradise, Shadab Restaurant, Cafe Bahar'
 )),

-- DELHI
('Delhi Historic Triangle & Mughal Architecture', 'https://delhitourism.gov.in/delhitourism/tourist_place/monuments.jsp', 'Delhi', 'attraction',
 jsonb_build_object(
   'monuments', jsonb_build_array('Qutub Minar', 'Humayuns Tomb', 'Red Fort', 'India Gate & Kartavya Path'),
   'connectivity', 'Delhi Metro connects all major heritage sites directly',
   'entry_costs', 'ASI monuments ₹35 - ₹50 per person'
 )),

('Old Delhi Chandni Chowk Food Trail', 'https://delhitourism.gov.in/delhitourism/food_beverages.jsp', 'Delhi', 'food',
 jsonb_build_object(
   'treats', jsonb_build_array('Paranthe Wali Gali stuffed paranthas', 'Chole Bhature at Sita Ram Diwan Chand', 'Jalebi at Old Famous Jalebi Wala', 'Karims Mughlai kebabs'),
   'price_range', '₹100 - ₹350 per person',
   'recommendations', 'Take e-rickshaws through Chandni Chowk lanes to avoid traffic.'
 )),

-- OOTY
('Nilgiri Mountain Railway Toy Train & Botanical Gardens', 'https://www.tamilnadutourism.tn.gov.in/destinations/ooty', 'Ooty', 'attraction',
 jsonb_build_object(
   'highlights', jsonb_build_array('UNESCO World Heritage Toy Train (Mettupalayam to Ooty)', 'Government Botanical Gardens', 'Doddabetta Peak (2637m)', 'Ooty Lake boating'),
   'costs', 'Toy train first class ₹205, garden entry ₹40',
   'weather', 'Pleasant throughout year, carry light jackets even in summer.'
 )),

-- BENGALURU
('Garden City & Craft Breweries of Bangalore', 'https://karnatakatourism.org/tourist-place/bengaluru/', 'Bengaluru', 'activity',
 jsonb_build_object(
   'spots', jsonb_build_array('Lalbagh Botanical Garden Glass House', 'Cubbon Park morning walk', 'Bangalore Palace', 'Indiranagar microbreweries'),
   'local_breakfast', 'Crispy Masala Dosa and Filter Coffee at Vidyarthi Bhavan or CTR Malleshwaram',
   'costs', 'Dosa breakfast ₹100 - ₹180, craft beer flight ₹400 - ₹800'
 ));
