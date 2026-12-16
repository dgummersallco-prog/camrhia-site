const J = (a: string[]) => a.join('\n\n')
export const SAMPLE_POSTS: Record<string, { title: string; body: string }> = {
  eiger: { title: 'A Misty Morning Elopement', body: J([
    'Some mornings feel like they were made for love stories, and this one was exactly that. When we arrived at the meadow just after sunrise, a soft blanket of mist drifted through the hills, turning the world quiet, calm, and incredibly beautiful. It was the perfect setting for an intimate elopement.',
    'The couple chose this spot for its peaceful, untouched feel — a place where they could focus on what mattered most: each other. With only the sounds of birds and the low rustle of grass around us, they exchanged vows, laughed through a few happy tears, and celebrated the start of their next chapter together.',
    '## The Beauty of a Simple Day',
    'What I love most about elopements is how intentional they are. Without the distractions of a big timeline or a large crowd, there’s space to be present, to take a deep breath, and to really feel the moment. This day was a beautiful reminder that a wedding doesn’t have to be elaborate to be unforgettable.',
    'As the mist slowly lifted and the sun began to warm the meadow, we spent some time exploring, capturing a few relaxed portraits, and soaking in the calm of the morning. It was a simple, heartfelt day — and one I’ll be thinking about for a long time.']) },
  rainier: { title: 'Sunrise Above the Clouds', body: J([
    'There’s something magical about being above the clouds. The world feels quieter, slower, and a little more unreal — like you’ve stepped into a different place for a moment. This sunrise session was one of those experiences that reminded me why I love what I do.',
    'We started the hike in the dark, headlamps on and coffee in hand, with a shared excitement for what was ahead. By the time we reached the ridge, the first light was spilling across the sky, painting the clouds in soft shades of gold and pink. It was cold, a little windy, and absolutely worth it.',
    '## A Moment to Remember',
    'What made this session so special wasn’t just the view, but the connection between the two of them. They were present, relaxed, and completely in it together — laughing, holding on to each other, and taking in a moment that felt bigger than the photos.',
    'As the sun climbed higher, the clouds began to shift, revealing layers of mountains in the distance. We spent the morning exploring, capturing a mix of quiet, intimate moments and wide, breathtaking portraits. It was a simple, beautiful reminder of how powerful nature can be — and how meaningful it is to experience it with someone you love.']) },
  denali: { title: 'Notes from a Winter Wedding', body: J([
    'There’s a special kind of magic that comes with a winter wedding. The air is crisp, the world feels a little quieter, and everything seems to have a soft, romantic glow. This day was a perfect reminder of how beautiful a wedding can be in the heart of winter.',
    'From the snow-dusted trees to the warm candlelight at the reception, every detail felt intentional and true to the couple. They embraced the season fully, creating a celebration that was cozy, elegant, and unforgettable.',
    '## The Beauty of the Season',
    'What I love most about winter weddings is the contrast — the chilly outdoors and the warmth of the people inside. It brings a feeling of intimacy and togetherness that’s hard to recreate at any other time of year. The soft winter light also creates some of the most beautiful, natural portraits, with a calmness that makes the whole day feel timeless.',
    'This wedding was a true celebration of love, family, and the season. It reminded me that no matter the forecast, the most beautiful weddings are the ones that feel like you.']) },
  olympus: { title: 'An Evening at the Vineyard', body: J([
    'The vineyard was quieter than we expected, which made it feel even more special. As the sun dipped behind the hills, the light turned golden and soft, casting everything in a warm glow. We wandered between the rows, taking our time, letting the moment unfold naturally.',
    'It wasn’t just the scenery that made the evening memorable — it was the way we felt together. Calm, present, and so grateful to be there. Every little detail, from the rustling leaves to the distant sound of laughter from the tasting room, added to the magic of the night.',
    '## The Kind of Night You Don’t Plan',
    'Some of the best moments aren’t planned. They just happen when you’re in the right place with the right person. We didn’t have a set itinerary, just a few ideas and an open evening, and it turned out to be one of the most beautiful parts of the trip.',
    'As the sky faded into shades of lavender and blue, we found a quiet spot at the top of the vineyard, sat on a blanket, and watched the day turn into night. It was simple, peaceful, and exactly what we needed.']) },
  whitney: { title: 'Why I Love Golden Hour', body: J([
    'There’s something almost magical about golden hour. It’s that short window of time just after sunrise or before sunset when the light turns warm, soft, and incredibly flattering. As a photographer, it’s my favorite time to create — and it’s easy to see why.',
    'The light during golden hour has a natural glow that adds depth, warmth, and a sense of calm to every photo. It softens harsh shadows, brings out beautiful color, and gives everything a timeless, cinematic feel. Whether it’s a couples session, a family shoot, or a day of adventure, the atmosphere just feels a little more special.',
    '## A Few Tips for the Best Light',
    'If you’re planning a session and want to take advantage of golden hour, timing is key. Aim for about an hour after sunrise or an hour before sunset, and try to be a little flexible with your schedule. The exact timing can shift with the season, but the result is always worth it.',
    'More than anything, golden hour reminds me to slow down and be present. The light is beautiful, the pace is relaxed, and it creates the kind of moments that feel natural and real — the ones I love capturing most.']) },
  elbrus: { title: 'What to Wear to Your Session', body: J([
    'One of the most common questions I get is, “What should I wear to my session?” The good news is that you don’t need anything complicated. The right outfit can simply help you feel confident, comfortable, and like yourself — and that always shows in the photos.',
    'I usually recommend starting with neutral or earthy tones, soft textures, and pieces that move well. Think flowy dresses, classic layers, or simple, well-fitting basics. These choices photograph beautifully, feel timeless, and keep the focus on you and the connection we’re capturing.',
    '## A Few Things to Keep in Mind',
    'Try to avoid bold logos or busy patterns, as they can be a bit distracting in photos. Coordinating (rather than matching) with your partner or family also helps create a cohesive look without feeling too posed. And most importantly, wear something that feels good — if you’re comfortable, it shows.',
    'At the end of the day, there’s no single “right” outfit. My goal is to capture you naturally, so choose pieces that reflect your style and the season, and we’ll take care of the rest.']) },
  etna: { title: 'Behind the Scenes of a Wedding Day', body: J([
    'A wedding day goes by quickly, and there’s so much that happens behind the scenes to make it all come together. From the quiet moments of getting ready to the energy on the dance floor, it’s a full day of emotion, coordination, and little details that add up to something truly special.',
    'My goal as a photographer is to be there for it all — not just the big moments, but also the in-between ones. The nervous excitement, the deep breaths, the quick hugs, and the laughter with your favorite people are often the moments that tell the most meaningful story.',
    '## What a Typical Day Looks Like',
    'While every wedding is a little different, the day usually starts with getting ready and capturing the details — your dress, rings, and all the thoughtful touches you’ve chosen. From there, the timeline flows into the ceremony, portraits, and finally, the celebration with family and friends.',
    'It’s a mix of planned moments and real, unscripted ones, and that’s what I love most about it. Being able to document the whole story, from start to finish, is an honor and always a highlight.']) },
  shasta: { title: 'A Summer Afternoon with the Johnsons', body: J([
    'Some sessions just feel easy from the start, and the Johnsons’ family session was one of those. We met on a sunny afternoon at their favorite park, and from the moment we began, it was full of laughter, play, and all the little moments that make family life so special.',
    'The kids brought so much energy and joy, keeping everyone smiling the whole time. We spent the afternoon exploring, playing in the grass, and capturing the kind of natural moments that tell their story — genuine, connected, and full of personality.',
    '## The Beauty in the Everyday',
    'What I love most about family sessions is how they highlight the simple things — the way you laugh together, the way your kids lean in close, and the way it all feels so real. It’s not about perfect poses, but about capturing the connection and joy that you share.',
    'The Johnsons reminded me that the best photos often come from just being together, enjoying the moment, and letting things unfold naturally. It was a beautiful afternoon and a true joy to document.']) },
  blanc: { title: 'Five Tips for Natural Poses', body: J([
    'Feeling a little nervous in front of the camera? You’re not alone — most people do! The good news is that natural, relaxed photos aren’t about perfect poses. They’re about simple movements, connection, and feeling comfortable.',
    'Over the years, I’ve found a few go-to tips that help couples and families look and feel like themselves during a session. Here are five of my favorites to keep in mind.',
    '## Simple Ways to Feel Natural',
    ['1. **Focus on each other.** Instead of the camera, look at your partner, your kids, or just enjoy the moment together. Real connection always photographs beautifully.',
     '2. **Keep moving.** Small movements — like walking, swaying, or a gentle spin — help you relax and create natural, candid moments.',
     '3. **Use your hands.** Hold hands, brush hair back, or wrap an arm around each other. These simple gestures add warmth and emotion to your photos.',
     '4. **Don’t worry about “perfect.”** The most meaningful photos often come from genuine laughs, little in-between moments, and real expressions.',
     '5. **Trust the process.** I’ll guide you the whole way, with easy prompts and natural direction, so you can relax and simply be yourselves.'].join('\n'),
    'With a few simple tips and a little trust, you’ll end up with photos that feel natural, genuine, and completely you.']) },
  kenya: { title: 'Our Favorite Beach Sessions', body: J([
    'There’s something undeniably special about photographing people at the beach. The combination of open space, natural light, and the ever-changing backdrop creates a setting that feels both effortless and deeply romantic. Beach sessions have a way of bringing out a relaxed, authentic side of people, and they consistently result in some of our most meaningful images.',
    'One of the biggest reasons we love beach sessions is the light. As the sun gets lower in the sky, it wraps everything in a warm, golden glow that’s incredibly flattering and full of depth. The soft, directional light, the shimmer on the water, and the changing colors in the sky add a natural richness to the photos that simply can’t be replicated in a studio.',
    '## The Magic of Natural Moments',
    'Beach sessions also invite movement, which makes the experience feel more like a fun date than a formal photoshoot. Whether it’s walking along the shoreline, splashing in the waves, or simply laughing together in the sand, those natural moments create genuine connection in front of the camera. We’re not looking for perfectly posed images—we want to capture the in-between moments, the real laughter, and the way you interact with each other.',
    'The beach is a place where it’s easy to let go, be present, and just enjoy the moment. That sense of ease always comes through in the final photos, resulting in images that feel warm, candid, and timeless.',
    'In short, beach sessions are a favorite because they bring together everything we love about photography: beautiful natural light, genuine movement, and a setting that feels both expansive and intimate. They’re a reminder that the simplest places can create the most lasting memories.']) },
  fuji: {
    title: 'A Guide to Planning Your Engagement Session',
    body: J([
      'An engagement session is more than just a chance to take beautiful photos — it’s a relaxed, meaningful way to celebrate this season of your life together. It also helps you get comfortable in front of the camera before the wedding day, so you can feel more confident and at ease when it matters most.',
      '## Choosing the Right Location',
      'The location you choose sets the tone for your photos and should feel like a natural fit for you as a couple. It might be a place that’s meaningful to your story, like your favorite coffee shop, a scenic overlook, or the neighborhood where you first met. Think about places where you can relax, be yourselves, and enjoy the time together — that genuine comfort always shows in your photos.',
      'Outfits are another important piece of the puzzle. Aim for looks that feel like you, but with a bit of extra polish. Coordinating colors (rather than matching exactly) tends to photograph beautifully, and lighter, neutral tones often work well in a variety of settings. Most importantly, choose outfits you feel good in so you can move, laugh, and be fully present.',
      'Finally, try to approach your session with a sense of fun and flexibility. Don’t worry about posing perfectly — I’ll guide you throughout, and we’ll focus on natural movement, connection, and real moments. The best engagement photos happen when you’re simply enjoying each other, and that’s exactly what this session is all about.',
    ]),
  },
  cervin: {
    title: 'The Story of a Hillside Wedding',
    body: J([
      'Some weddings just feel different from the start, and this hillside celebration was one of them. Set against rolling hills and a golden sunset, it was a day full of warmth, emotion, and so much love.',
      'The couple kept things simple and intentional, with a focus on what mattered most — spending time with their favorite people and soaking in every moment together. The setting added a natural beauty that made the day feel both relaxed and unforgettable.',
      '## A Day to Remember',
      'From the heartfelt vows to the laughter during dinner, everything about this day felt genuine and true to them. As the sun dipped below the hills, the celebration continued under a canopy of lights, with dancing, toasts, and a whole lot of joy.',
      'It was the perfect reminder of why I love what I do — capturing real moments, in beautiful places, for people who are deeply in love.',
    ]),
  },
}
export function samplePost(design?: string): { title: string; body: string } {
  return SAMPLE_POSTS[String(design ?? '')] ?? SAMPLE_POSTS.eiger
}
