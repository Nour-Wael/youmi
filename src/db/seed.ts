import {eq} from 'drizzle-orm';
import {db} from './index.ts';
import {
  adhkarFavorites,
  adhkarLogs,
  budgets,
  events,
  focusSessions,
  goals,
  groceryItems,
  habitLogs,
  habits,
  ibadahReflections,
  ibadahSettings,
  journalEntries,
  journalNotebooks,
  journalPages,
  meals,
  milestones,
  notes,
  personalDuas,
  prayerLogs,
  preferences,
  quranBookmarks,
  quranReadings,
  sleepLogs,
  tasks,
  transactions,
  users,
  visionItems,
  waterLogs,
  wellnessLogs,
  workouts,
} from './schema.ts';

function isoDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName: string,
  photoUrl: string,
) {
  try {
    const safeName = (displayName || email.split('@')[0] || 'Friend').slice(0, 60);
    const result = await db
      .insert(users)
      .values({uid, email, displayName: safeName, photoUrl: photoUrl || ''})
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: safeName,
          photoUrl: photoUrl || '',
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Could not load your account right now.', {cause: error});
  }
}

export async function ensurePreferences(userId: number, firstName: string) {
  try {
    const existing = await db
      .select()
      .from(preferences)
      .where(eq(preferences.userId, userId));
    if (existing.length > 0) return existing[0];

    const inserted = await db
      .insert(preferences)
      .values({
        userId,
        greetingName: firstName || 'Friend',
        themeMode: 'auto',
        timeOverride: 'auto',
        waterGoalMl: 2000,
        glassSizeMl: 250,
        atmosphereLabel: 'Gentle breeze · Soft light',
        languageMode: 'mixed',
        hasSeeded: false,
      })
      .onConflictDoNothing()
      .returning();

    if (inserted.length > 0) return inserted[0];
    const retry = await db.select().from(preferences).where(eq(preferences.userId, userId));
    return retry[0];
  } catch (error) {
    console.error('Database preferences lookup failed:', error);
    throw new Error('Could not load your preferences.', {cause: error});
  }
}

export async function ensureIbadahSettings(userId: number) {
  try {
    const existing = await db
      .select()
      .from(ibadahSettings)
      .where(eq(ibadahSettings.userId, userId));
    if (existing.length > 0) return existing[0];

    const inserted = await db
      .insert(ibadahSettings)
      .values({
        userId,
        city: '',
        country: '',
        latitude: '',
        longitude: '',
        calculationMethod: 5,
        dailyQuranGoalPages: 4,
        dailyQuranGoalMinutes: 15,
        reminderEnabled: false,
        reminderMinutesBefore: 10,
      })
      .onConflictDoNothing()
      .returning();

    if (inserted.length > 0) return inserted[0];
    const retry = await db.select().from(ibadahSettings).where(eq(ibadahSettings.userId, userId));
    return retry[0];
  } catch (error) {
    console.error('Database ibadah settings lookup failed:', error);
    throw new Error('Could not load your Ibadah settings.', {cause: error});
  }
}

export async function seedStarterDataForUser(userId: number) {
  try {
    const today = isoDateOffset(0);
    const yesterday = isoDateOffset(-1);
    const tomorrow = isoDateOffset(1);
    const inTwoDays = isoDateOffset(2);
    const inThreeDays = isoDateOffset(3);
    const twoDaysAgo = isoDateOffset(-2);
    const threeDaysAgo = isoDateOffset(-3);
    const fourDaysAgo = isoDateOffset(-4);

    await db.transaction(async (tx) => {
      // Seed gentle tasks across the week
      await tx.insert(tasks).values([
        {
          userId,
          title: 'Open the windows & drink warm lemon water',
          date: today,
          time: '07:45',
          durationMinutes: 15,
          priority: 'medium',
          category: 'Wellness',
          notes: 'Start slowly before checking messages.',
          completed: true,
        },
        {
          userId,
          title: 'Sketch layout notes for personal project',
          date: today,
          time: '09:30',
          durationMinutes: 60,
          priority: 'high',
          category: 'Work',
          notes: 'Focus on the three core user moments first.',
          completed: true,
        },
        {
          userId,
          title: 'Reply to Maya about weekend coffee walk',
          date: today,
          time: '12:15',
          durationMinutes: 15,
          priority: 'low',
          category: 'Social',
          notes: 'Suggest the bakery near the park.',
          completed: false,
        },
        {
          userId,
          title: 'Grocery run for berries, greens & oat milk',
          date: today,
          time: '17:30',
          durationMinutes: 40,
          priority: 'medium',
          category: 'Personal',
          notes: 'Pick up fresh mint too.',
          completed: false,
        },
        {
          userId,
          title: 'Read two chapters with herbal tea',
          date: today,
          time: '21:00',
          durationMinutes: 30,
          priority: 'low',
          category: 'Wellness',
          notes: 'Keep phone outside the bedroom.',
          completed: false,
        },
        {
          userId,
          title: 'Organize desk & water balcony plants',
          date: tomorrow,
          time: '08:30',
          durationMinutes: 25,
          priority: 'medium',
          category: 'Personal',
          notes: '',
          completed: false,
        },
        {
          userId,
          title: 'Weekly budget review (15 mins)',
          date: inTwoDays,
          time: '18:00',
          durationMinutes: 20,
          priority: 'medium',
          category: 'Finance',
          notes: 'Log groceries and update dining envelope.',
          completed: false,
        },
      ]);

      // Seed calendar events
      await tx.insert(events).values([
        {
          userId,
          title: 'Morning focus block',
          date: today,
          startTime: '09:00',
          durationMinutes: 90,
          category: 'Work',
          description: 'Deep creative work with notifications paused.',
        },
        {
          userId,
          title: 'Midday sunlit walk',
          date: today,
          startTime: '13:00',
          durationMinutes: 30,
          category: 'Wellness',
          description: 'Step outside for fresh air and daylight.',
        },
        {
          userId,
          title: 'Pilates & slow stretch class',
          date: today,
          startTime: '18:15',
          durationMinutes: 50,
          category: 'Wellness',
          description: 'Studio B — bring water bottle.',
        },
        {
          userId,
          title: 'Lunch catch-up with Hana',
          date: tomorrow,
          startTime: '12:30',
          durationMinutes: 75,
          category: 'Social',
          description: 'Garden terrace table reserved under Hana.',
        },
        {
          userId,
          title: 'Creative review & next week planning',
          date: inTwoDays,
          startTime: '10:00',
          durationMinutes: 60,
          category: 'Work',
          description: 'Review milestones and protect quiet hours.',
        },
        {
          userId,
          title: 'Sunday farmers market',
          date: inThreeDays,
          startTime: '09:30',
          durationMinutes: 90,
          category: 'Personal',
          description: 'Flowers, seasonal fruit, and sourdough.',
        },
      ]);

      // Seed hydration
      await tx.insert(waterLogs).values([
        {userId, date: today, amountMl: 1250, glasses: 5},
        {userId, date: yesterday, amountMl: 2000, glasses: 8},
        {userId, date: twoDaysAgo, amountMl: 1750, glasses: 7},
        {userId, date: threeDaysAgo, amountMl: 1500, glasses: 6},
      ]);

      // Seed botanical habits
      const insertedHabits = await tx
        .insert(habits)
        .values([
          {
            userId,
            name: 'Morning Stretch',
            flowerType: 'cherry',
            color: '#F1C5D0',
            frequency: 'daily',
            reminderTime: '07:30',
            description: 'Five gentle minutes to wake up shoulders and spine.',
          },
          {
            userId,
            name: 'Mindful Reading',
            flowerType: 'lavender',
            color: '#A995D1',
            frequency: 'daily',
            reminderTime: '21:15',
            description: 'At least 15 pages before sleep without screens.',
          },
          {
            userId,
            name: 'Outside Walk',
            flowerType: 'chamomile',
            color: '#B8CEB2',
            frequency: 'daily',
            reminderTime: '13:00',
            description: 'Daylight, trees, and no headphones for part of it.',
          },
          {
            userId,
            name: 'Gratitude Line',
            flowerType: 'lotus',
            color: '#E7B6C8',
            frequency: 'daily',
            reminderTime: '20:45',
            description: 'Write one small good moment from today.',
          },
          {
            userId,
            name: 'Herbal Tea Break',
            flowerType: 'sunflower',
            color: '#E7C87E',
            frequency: 'weekdays',
            reminderTime: '15:30',
            description: 'A quiet pause away from the desk.',
            category: 'general',
          },
          {
            userId,
            name: 'Quran Reading | ورد القرآن',
            flowerType: 'lotus',
            color: '#B8CEB2',
            frequency: 'daily',
            reminderTime: '06:30',
            description: 'A peaceful daily portion of recitation and reflection.',
            category: 'ibadah',
          },
          {
            userId,
            name: 'Morning & Evening Adhkar | الأذكار',
            flowerType: 'lavender',
            color: '#A995D1',
            frequency: 'daily',
            reminderTime: '07:15',
            description: 'Gentle remembrance at the start and close of the day.',
            category: 'ibadah',
          },
        ])
        .returning();

      const habitLogRows: Array<{userId: number; habitId: number; date: string}> = [];
      const historyCounts = [16, 12, 9, 6, 4, 8, 5]; // Shows diverse Orchard growth stages right away
      insertedHabits.forEach((h, idx) => {
        const count = historyCounts[idx] ?? 3;
        for (let offset = idx === 0 || idx === 1 ? 0 : 1; offset < count + (idx === 0 || idx === 1 ? 0 : 1); offset++) {
          habitLogRows.push({
            userId,
            habitId: h.id,
            date: isoDateOffset(-offset),
          });
        }
      });
      await tx.insert(habitLogs).values(habitLogRows).onConflictDoNothing();

      // Seed journal entries
      await tx.insert(journalEntries).values([
        {
          userId,
          date: today,
          title: 'Slow light across the desk',
          mood: 'calm',
          prompt: 'What small moment brought a quiet sense of ease today?',
          content:
            'Opening the curtains before checking my phone changed the entire pace of the morning. The air felt cool, the tea tasted floral, and I gave myself permission to start with just one meaningful task.',
          gratitude: JSON.stringify([
            'Golden light on the kitchen table',
            'A thoughtful voice note from an old friend',
            'Having thirty unhurried minutes to plan the week',
          ]),
          photoUrl: '',
        },
        {
          userId,
          date: yesterday,
          title: 'Finding a steadier rhythm',
          mood: 'radiant',
          prompt: 'What energized you most this afternoon?',
          content:
            'Walking under the trees during lunch cleared every tangled thought. I finished my priorities earlier than expected and cooked a simple pasta dinner with basil.',
          gratitude: JSON.stringify([
            'Fresh air after rain',
            'Warm homemade dinner',
            'Sleeping deeply through the night',
          ]),
          photoUrl: '',
        },
      ]);

      // Seed interactive scrapbook notebooks & decorated pages
      await insertStarterNotebooks(tx, userId, today, yesterday, twoDaysAgo);

      // Seed goals & milestones
      const [goal1, goal2, goal3] = await tx
        .insert(goals)
        .values([
          {
            userId,
            title: 'Build a restorative morning routine',
            category: 'Wellness',
            targetDate: isoDateOffset(45),
            description: 'Keep the first 30 minutes of each day gentle, screen-free, and grounded.',
            color: '#B8CEB2',
          },
          {
            userId,
            title: 'Save a calm travel fund',
            category: 'Finance',
            targetDate: isoDateOffset(120),
            description: 'Set aside small weekly transfers toward an autumn coastal getaway.',
            color: '#A995D1',
          },
          {
            userId,
            title: 'Read 12 meaningful books this year',
            category: 'Growth',
            targetDate: isoDateOffset(180),
            description: 'Mix essays, gentle fiction, and creative craft books.',
            color: '#F1C5D0',
          },
        ])
        .returning();

      await tx.insert(milestones).values([
        {userId, goalId: goal1.id, title: 'Charge phone outside the bedroom for 7 nights', completed: true},
        {userId, goalId: goal1.id, title: 'Pair morning stretch with warm water', completed: true},
        {userId, goalId: goal1.id, title: 'Maintain the routine for 21 gentle days', completed: false},
        {userId, goalId: goal2.id, title: 'Open dedicated savings envelope', completed: true},
        {userId, goalId: goal2.id, title: 'Reach the first $500 milestone', completed: false},
        {userId, goalId: goal2.id, title: 'Book train tickets early', completed: false},
        {userId, goalId: goal3.id, title: 'Curate a cozy 12-book reading list', completed: true},
        {userId, goalId: goal3.id, title: 'Finish 4 books by spring', completed: false},
        {userId, goalId: goal3.id, title: 'Host a quiet Sunday book swap', completed: false},
      ]);

      // Seed vision board
      await tx.insert(visionItems).values([
        {
          userId,
          title: 'Soft Mornings',
          caption: 'Sunlight, linen curtains, warm ceramic mug, unhurried breath.',
          category: 'Wellness',
          imageUrl: '/src/assets/images/youmi_botanical_emblem_1798051053250.jpg',
          surfaceTone: 'cream',
        },
        {
          userId,
          title: 'Slow Travel & Sea Air',
          caption: 'Quiet coastal walks, handwritten postcards, fresh citrus.',
          category: 'Adventure',
          imageUrl: '',
          surfaceTone: 'lavender',
        },
        {
          userId,
          title: 'Steady Consistency',
          caption: 'Tiny daily acts compound into a whole orchard over time.',
          category: 'Growth',
          imageUrl: '',
          surfaceTone: 'sage',
        },
        {
          userId,
          title: 'A Cozy Creative Desk',
          caption: 'Fresh flowers, clear surface, and space for big calm ideas.',
          category: 'Home',
          imageUrl: '',
          surfaceTone: 'blush',
        },
      ]);

      // Seed wellness & sleep
      await tx.insert(wellnessLogs).values([
        {
          userId,
          date: today,
          energy: 4,
          stress: 2,
          calm: 4,
          selfCareJson: JSON.stringify(['Morning sunlight', 'Herbal tea']),
          reflection: 'Feeling balanced and open to a slower pace today.',
        },
      ]);

      await tx.insert(sleepLogs).values([
        {userId, date: today, bedtime: '22:45', wakeTime: '06:50', durationMinutes: 485, quality: 4, notes: 'Woke naturally before alarm.'},
        {userId, date: yesterday, bedtime: '23:10', wakeTime: '07:05', durationMinutes: 475, quality: 4, notes: 'Quiet rain helped.'},
        {userId, date: twoDaysAgo, bedtime: '22:30', wakeTime: '06:45', durationMinutes: 495, quality: 5, notes: 'Best sleep of the week.'},
        {userId, date: threeDaysAgo, bedtime: '23:45', wakeTime: '07:15', durationMinutes: 450, quality: 3, notes: 'Late screen time.'},
        {userId, date: fourDaysAgo, bedtime: '22:50', wakeTime: '06:55', durationMinutes: 485, quality: 4, notes: 'Chamomile tea worked nicely.'},
      ]);

      // Seed workouts
      await tx.insert(workouts).values([
        {userId, date: today, title: 'Sunset Pilates Flow', type: 'Pilates', durationMinutes: 45, intensity: 'moderate', notes: 'Core and gentle hip opening.', completed: true},
        {userId, date: twoDaysAgo, title: 'Park Meadow Walk', type: 'Walking', durationMinutes: 35, intensity: 'gentle', notes: 'Brisk loop around the duck pond.', completed: true},
        {userId, date: fourDaysAgo, title: 'Morning Yoga Stretch', type: 'Yoga', durationMinutes: 25, intensity: 'gentle', notes: 'Focused on shoulder release.', completed: true},
      ]);

      // Seed meals & grocery list
      await tx.insert(meals).values([
        {userId, date: today, slot: 'Breakfast', name: 'Greek yogurt with berries, honey & chia', calories: 340, notes: 'Paired with iced matcha.'},
        {userId, date: today, slot: 'Lunch', name: 'Warm grain bowl with roasted squash & tahini', calories: 520, notes: 'Added toasted pumpkin seeds.'},
        {userId, date: today, slot: 'Snack', name: 'Sliced pear & handful of almonds', calories: 190, notes: ''},
      ]);

      await tx.insert(groceryItems).values([
        {userId, name: 'Blueberries & fresh raspberries', category: 'Produce', checked: false},
        {userId, name: 'Baby spinach & fresh basil', category: 'Produce', checked: false},
        {userId, name: 'Oat milk (barista blend)', category: 'Pantry', checked: true},
        {userId, name: 'Sourdough country loaf', category: 'Bakery', checked: false},
        {userId, name: 'Chamomile & peppermint tea', category: 'Pantry', checked: false},
      ]);

      // Seed finance transactions & budgets
      await tx.insert(transactions).values([
        {userId, date: isoDateOffset(-5), title: 'Monthly studio stipend', amountCents: 340000, type: 'income', category: 'Income', notes: ''},
        {userId, date: today, title: 'Matcha & almond croissant', amountCents: 950, type: 'expense', category: 'Dining', notes: 'Midday treat.'},
        {userId, date: yesterday, title: 'Farmers market produce', amountCents: 4250, type: 'expense', category: 'Groceries', notes: 'Fruit, herbs, eggs.'},
        {userId, date: twoDaysAgo, title: 'Fresh bouquet of lavender & tulips', amountCents: 1800, type: 'expense', category: 'Home', notes: 'Brightened the desk.'},
        {userId, date: threeDaysAgo, title: 'Pilates studio drop-in', amountCents: 2800, type: 'expense', category: 'Wellness', notes: ''},
        {userId, date: fourDaysAgo, title: 'Apartment rent share', amountCents: 125000, type: 'expense', category: 'Living', notes: ''},
      ]);

      await tx.insert(budgets).values([
        {userId, category: 'Groceries', limitCents: 40000},
        {userId, category: 'Dining', limitCents: 20000},
        {userId, category: 'Wellness', limitCents: 15000},
        {userId, category: 'Home', limitCents: 12000},
        {userId, category: 'Living', limitCents: 135000},
      ]).onConflictDoNothing();

      // Seed personal notes & lists
      await tx.insert(notes).values([
        {
          userId,
          title: 'Cozy Books to Read Next',
          folder: 'Reading',
          kind: 'list',
          content: '',
          checklistJson: JSON.stringify([
            {id: 'b1', text: 'Braiding Sweetgrass — Robin Wall Kimmerer', done: true},
            {id: 'b2', text: 'The Comfort Book — Matt Haig', done: false},
            {id: 'b3', text: 'Wintering — Katherine May', done: false},
          ]),
          pinned: true,
        },
        {
          userId,
          title: 'Gentle Sunday Reset Notes',
          folder: 'Personal',
          kind: 'note',
          content: 'Fresh bedsheets, air out the living room, prep a pot of soup for Monday, write three small intentions for the week, and leave the evening wide open for rest.',
          checklistJson: '[]',
          pinned: true,
        },
        {
          userId,
          title: 'Weekend Getaway Packing',
          folder: 'Travel',
          kind: 'list',
          content: '',
          checklistJson: JSON.stringify([
            {id: 'p1', text: 'Linen scarf & light cardigan', done: false},
            {id: 'p2', text: 'Journal and favorite fountain pen', done: false},
            {id: 'p3', text: 'Reusable water bottle & lip balm', done: false},
          ]),
          pinned: false,
        },
      ]);

      await tx.insert(focusSessions).values([
        {userId, date: today, minutes: 25, label: 'Morning deep planning'},
        {userId, date: yesterday, minutes: 45, label: 'Creative writing session'},
      ]);

      await tx
        .update(preferences)
        .set({hasSeeded: true, updatedAt: new Date()})
        .where(eq(preferences.userId, userId));
    });
  } catch (error) {
    console.error('Starter data seed failed:', error);
    throw new Error('Could not initialize starter planner entries.', {cause: error});
  }
}

export async function clearUserPlannerData(userId: number) {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(ibadahReflections).where(eq(ibadahReflections.userId, userId));
      await tx.delete(personalDuas).where(eq(personalDuas.userId, userId));
      await tx.delete(adhkarFavorites).where(eq(adhkarFavorites.userId, userId));
      await tx.delete(adhkarLogs).where(eq(adhkarLogs.userId, userId));
      await tx.delete(quranBookmarks).where(eq(quranBookmarks.userId, userId));
      await tx.delete(quranReadings).where(eq(quranReadings.userId, userId));
      await tx.delete(prayerLogs).where(eq(prayerLogs.userId, userId));
      await tx.delete(ibadahSettings).where(eq(ibadahSettings.userId, userId));
      await tx.delete(focusSessions).where(eq(focusSessions.userId, userId));
      await tx.delete(notes).where(eq(notes.userId, userId));
      await tx.delete(budgets).where(eq(budgets.userId, userId));
      await tx.delete(transactions).where(eq(transactions.userId, userId));
      await tx.delete(groceryItems).where(eq(groceryItems.userId, userId));
      await tx.delete(meals).where(eq(meals.userId, userId));
      await tx.delete(workouts).where(eq(workouts.userId, userId));
      await tx.delete(sleepLogs).where(eq(sleepLogs.userId, userId));
      await tx.delete(wellnessLogs).where(eq(wellnessLogs.userId, userId));
      await tx.delete(visionItems).where(eq(visionItems.userId, userId));
      await tx.delete(milestones).where(eq(milestones.userId, userId));
      await tx.delete(goals).where(eq(goals.userId, userId));
      await tx.delete(journalPages).where(eq(journalPages.userId, userId));
      await tx.delete(journalNotebooks).where(eq(journalNotebooks.userId, userId));
      await tx.delete(journalEntries).where(eq(journalEntries.userId, userId));
      await tx.delete(habitLogs).where(eq(habitLogs.userId, userId));
      await tx.delete(habits).where(eq(habits.userId, userId));
      await tx.delete(waterLogs).where(eq(waterLogs.userId, userId));
      await tx.delete(events).where(eq(events.userId, userId));
      await tx.delete(tasks).where(eq(tasks.userId, userId));
      await tx
        .update(preferences)
        .set({hasSeeded: true, updatedAt: new Date()})
        .where(eq(preferences.userId, userId));
    });
  } catch (error) {
    console.error('Clear user data failed:', error);
    throw new Error('Could not clear planner data.', {cause: error});
  }
}

async function insertStarterNotebooks(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0] | typeof db,
  userId: number,
  today: string,
  yesterday: string,
  twoDaysAgo: string,
) {
  const [dailyNb, memoriesNb, studyNb, travelNb] = await tx
    .insert(journalNotebooks)
    .values([
      {
        userId,
        title: 'My Daily Journal',
        description: 'Morning reflections, quiet tea breaks, and small moments worth keeping.',
        coverStyle: 'daily',
        coverColor: '#F8F1E7',
        ribbonColor: '#F1C5D0',
      },
      {
        userId,
        title: 'Memories',
        description: 'Polaroids, little ticket stubs, and favorite sunlit afternoons.',
        coverStyle: 'memories',
        coverColor: '#F7E1E6',
        ribbonColor: '#A995D1',
      },
      {
        userId,
        title: 'Study Notes',
        description: 'Focused sessions, reading quotes, and gentle learning logs.',
        coverStyle: 'study',
        coverColor: '#E3ECE0',
        ribbonColor: '#E9C46A',
      },
      {
        userId,
        title: 'Travel Diary',
        description: 'Postcards, window seats, cafes, and favorite corners of the map.',
        coverStyle: 'travel',
        coverColor: '#DFE7F2',
        ribbonColor: '#F1C5D0',
      },
    ])
    .returning();

  await tx.insert(journalPages).values([
    {
      userId,
      notebookId: dailyNb.id,
      pageOrder: 0,
      title: 'Slow light across the desk',
      date: today,
      mood: 'calm',
      paperStyle: 'lined',
      paperTint: 'cream',
      borderStyle: 'botanical',
      templateId: 'daily',
      elementsJson: JSON.stringify([
        {id: 'd1-w1', type: 'washi', x: 6, y: 3, width: 28, height: 4.8, rotation: -3, zIndex: 2, patternId: 'lavender_dots'},
        {id: 'd1-s1', type: 'sticker', x: 76, y: 3, width: 16, rotation: 8, zIndex: 4, stickerId: 'daisy'},
        {id: 'd1-l1', type: 'label', x: 8, y: 9.5, width: 22, height: 5.8, rotation: -1.5, zIndex: 3, stickerId: 'lbl_today'},
        {id: 'd1-h1', type: 'heading', x: 8, y: 16, width: 76, rotation: 0, zIndex: 3, content: 'Slow light across the desk', fontFamily: 'hand', fontSize: 28, color: '#51445F', align: 'left'},
        {id: 'd1-t1', type: 'text', x: 8, y: 26, width: 84, rotation: 0, zIndex: 3, content: 'Opening the curtains before checking my phone changed the entire pace of the morning. The air felt cool, the tea tasted floral, and I gave myself permission to begin slowly with just one meaningful task.', fontFamily: 'sans', fontSize: 13.5, color: '#51445F', align: 'left'},
        {id: 'd1-n1', type: 'sticky', x: 50, y: 58, width: 42, height: 24, rotation: 2.2, zIndex: 5, content: 'Little note to self:\nUnhurried mornings make the whole day feel kinder.', fontFamily: 'hand', fontSize: 18, color: '#5A4A36', bgColor: '#FDF3D7'},
        {id: 'd1-s2', type: 'sticker', x: 10, y: 69, width: 18, rotation: -6, zIndex: 4, stickerId: 'coffee'},
      ]),
    },
    {
      userId,
      notebookId: dailyNb.id,
      pageOrder: 1,
      title: 'Three small gratitudes',
      date: yesterday,
      mood: 'radiant',
      paperStyle: 'dotted',
      paperTint: 'ivory',
      borderStyle: 'dashed',
      templateId: 'gratitude',
      elementsJson: JSON.stringify([
        {id: 'd2-w1', type: 'washi', x: 35, y: 2.5, width: 30, height: 5, rotation: 1, zIndex: 2, patternId: 'butter_plaid'},
        {id: 'd2-h1', type: 'heading', x: 10, y: 9, width: 80, rotation: 0, zIndex: 3, content: 'Three small gratitudes', fontFamily: 'hand', fontSize: 30, color: '#51445F', align: 'center'},
        {id: 'd2-s1', type: 'sticker', x: 75, y: 10, width: 14, rotation: 9, zIndex: 4, stickerId: 'sun'},
        {id: 'd2-n1', type: 'sticky', x: 10, y: 21, width: 80, height: 17, rotation: -1, zIndex: 3, content: '1. Golden light resting across the kitchen table while the kettle hummed.', fontFamily: 'sans', fontSize: 13.5, color: '#5A4A36', bgColor: '#FDF3D7'},
        {id: 'd2-n2', type: 'sticky', x: 10, y: 42, width: 80, height: 17, rotation: 1.2, zIndex: 3, content: '2. A thoughtful voice note from an old friend right when I needed a smile.', fontFamily: 'sans', fontSize: 13.5, color: '#60404B', bgColor: '#FBE3E9'},
        {id: 'd2-n3', type: 'sticky', x: 10, y: 63, width: 80, height: 17, rotation: -0.6, zIndex: 3, content: '3. Thirty quiet minutes to tidy the desk and breathe deeply.', fontFamily: 'sans', fontSize: 13.5, color: '#3F523C', bgColor: '#E3EEE0'},
        {id: 'd2-s2', type: 'sticker', x: 42, y: 82, width: 16, rotation: -4, zIndex: 4, stickerId: 'bouquet'},
      ]),
    },
    {
      userId,
      notebookId: dailyNb.id,
      pageOrder: 2,
      title: 'How my heart feels',
      date: today,
      mood: 'reflective',
      paperStyle: 'dotted',
      paperTint: 'lavender',
      borderStyle: 'stitch',
      templateId: 'mood',
      elementsJson: JSON.stringify([
        {id: 'd3-h1', type: 'heading', x: 8, y: 7, width: 72, rotation: 0, zIndex: 3, content: 'How my heart feels', fontFamily: 'hand', fontSize: 29, color: '#4B3E5E', align: 'left'},
        {id: 'd3-s1', type: 'sticker', x: 75, y: 5, width: 16, rotation: -8, zIndex: 4, stickerId: 'cloud'},
        {id: 'd3-l1', type: 'label', x: 8, y: 17, width: 31, height: 5.8, rotation: -2, zIndex: 3, stickerId: 'lbl_moments'},
        {id: 'd3-t1', type: 'text', x: 8, y: 27, width: 84, rotation: 0, zIndex: 3, content: 'Energy: ● ● ● ● ○    Calm: ● ● ● ● ○    Joy: ● ● ● ● ●', fontFamily: 'sans', fontSize: 12.5, color: '#4B3E5E', align: 'left'},
        {id: 'd3-t2', type: 'text', x: 8, y: 36, width: 84, rotation: 0, zIndex: 3, content: 'Feeling steady and gently hopeful today. Walking outside after lunch cleared every tangled thought.', fontFamily: 'sans', fontSize: 13.5, color: '#4B3E5E', align: 'left'},
        {id: 'd3-s2', type: 'sticker', x: 10, y: 69, width: 20, rotation: 5, zIndex: 4, stickerId: 'rainbow'},
        {id: 'd3-s3', type: 'sticker', x: 72, y: 73, width: 15, rotation: -6, zIndex: 4, stickerId: 'sparkles'},
      ]),
    },
    {
      userId,
      notebookId: dailyNb.id,
      pageOrder: 3,
      title: 'Evening wind-down',
      date: twoDaysAgo,
      mood: 'tender',
      paperStyle: 'dotted',
      paperTint: 'night',
      borderStyle: 'none',
      templateId: 'dream',
      elementsJson: JSON.stringify([
        {id: 'd4-w1', type: 'washi', x: 8, y: 4, width: 34, height: 5, rotation: -2, zIndex: 2, patternId: 'sky_stars'},
        {id: 'd4-s1', type: 'sticker', x: 74, y: 5, width: 16, rotation: 8, zIndex: 4, stickerId: 'moon'},
        {id: 'd4-h1', type: 'heading', x: 10, y: 13, width: 72, rotation: 0, zIndex: 3, content: 'Last night’s quiet sky', fontFamily: 'hand', fontSize: 29, color: '#F5EFF8', align: 'left'},
        {id: 'd4-t1', type: 'text', x: 10, y: 24, width: 80, rotation: 0, zIndex: 3, content: 'Rain tapped gently against the window while I brewed peppermint tea. Tonight I’m putting the phone away early and reading two chapters.', fontFamily: 'sans', fontSize: 13.5, color: '#E8DFF2', align: 'left'},
        {id: 'd4-s2', type: 'sticker', x: 12, y: 72, width: 16, rotation: -8, zIndex: 4, stickerId: 'stars'},
        {id: 'd4-s3', type: 'sticker', x: 70, y: 73, width: 15, rotation: 6, zIndex: 4, stickerId: 'candle'},
      ]),
    },
    // Memories Notebook
    {
      userId,
      notebookId: memoriesNb.id,
      pageOrder: 0,
      title: 'Botanical afternoon',
      date: yesterday,
      mood: 'joyful',
      paperStyle: 'blank',
      paperTint: 'blush',
      borderStyle: 'dashed',
      templateId: 'memory',
      elementsJson: JSON.stringify([
        {id: 'm1-w1', type: 'washi', x: 30, y: 3, width: 40, height: 5, rotation: -2, zIndex: 5, patternId: 'gingham_blush'},
        {id: 'm1-l1', type: 'label', x: 8, y: 9, width: 26, height: 5.8, rotation: -3, zIndex: 4, stickerId: 'lbl_memories'},
        {id: 'm1-p1', type: 'photo', x: 17, y: 18, width: 66, height: 49, rotation: -2, zIndex: 3, src: '/src/assets/images/youmi_botanical_emblem_1798051053250.jpg', caption: 'Pressed blooms & soft cream paper', frameStyle: 'polaroid', cropX: 50, cropY: 50, cropZoom: 1},
        {id: 'm1-s1', type: 'sticker', x: 72, y: 12, width: 17, rotation: 14, zIndex: 6, stickerId: 'bow'},
        {id: 'm1-s2', type: 'sticker', x: 8, y: 60, width: 16, rotation: -12, zIndex: 6, stickerId: 'tulip'},
        {id: 'm1-t1', type: 'text', x: 12, y: 74, width: 76, rotation: 0, zIndex: 4, content: 'A favorite little keepsake from a slow weekend spent painting and listening to rain.', fontFamily: 'hand', fontSize: 20, color: '#593F4A', align: 'center'},
      ]),
    },
    {
      userId,
      notebookId: memoriesNb.id,
      pageOrder: 1,
      title: 'Little comforts',
      date: twoDaysAgo,
      mood: 'calm',
      paperStyle: 'dotted',
      paperTint: 'peach',
      borderStyle: 'stitch',
      templateId: 'self_care',
      elementsJson: JSON.stringify([
        {id: 'm2-w1', type: 'washi', x: 8, y: 3, width: 32, height: 4.8, rotation: 2, zIndex: 2, patternId: 'peach_diagonal'},
        {id: 'm2-h1', type: 'heading', x: 8, y: 11, width: 70, rotation: 0, zIndex: 3, content: 'Soft moments I loved', fontFamily: 'hand', fontSize: 28, color: '#5D443A', align: 'left'},
        {id: 'm2-s1', type: 'sticker', x: 76, y: 6, width: 15, rotation: -5, zIndex: 4, stickerId: 'butterfly'},
        {id: 'm2-r1', type: 'scrap', x: 10, y: 26, width: 80, height: 22, rotation: -1, zIndex: 2, content: 'Warm sourdough toast, fresh berries, and leaving the afternoon completely unscheduled.', fontFamily: 'hand', fontSize: 20, color: '#5A4A36', bgColor: '#FFFDF7'},
        {id: 'm2-l1', type: 'label', x: 10, y: 56, width: 27, height: 5.8, rotation: 2, zIndex: 4, stickerId: 'lbl_favorite'},
        {id: 'm2-s2', type: 'sticker', x: 70, y: 66, width: 17, rotation: 7, zIndex: 4, stickerId: 'plant'},
      ]),
    },
    // Study Notes
    {
      userId,
      notebookId: studyNb.id,
      pageOrder: 0,
      title: 'Reading & focus log',
      date: today,
      mood: 'calm',
      paperStyle: 'grid',
      paperTint: 'sage',
      borderStyle: 'double',
      templateId: 'study',
      elementsJson: JSON.stringify([
        {id: 's1-h1', type: 'heading', x: 8, y: 6, width: 70, rotation: 0, zIndex: 3, content: 'Reading & focus log', fontFamily: 'hand', fontSize: 28, color: '#3F4E3C', align: 'left'},
        {id: 's1-s1', type: 'sticker', x: 76, y: 5, width: 16, rotation: 5, zIndex: 4, stickerId: 'book'},
        {id: 's1-l1', type: 'label', x: 8, y: 16, width: 25, height: 5.8, rotation: 0, zIndex: 3, stickerId: 'lbl_important'},
        {id: 's1-t1', type: 'text', x: 8, y: 25, width: 84, rotation: 0, zIndex: 3, content: '• Finish chapter 4 notes cleanly\n• Highlight three passages worth revisiting\n• Review flashcards for 15 calm minutes', fontFamily: 'sans', fontSize: 13.5, color: '#3F4E3C', align: 'left', isBulletList: true},
        {id: 's1-n1', type: 'sticky', x: 8, y: 60, width: 45, height: 22, rotation: -1.5, zIndex: 4, content: 'Focus rhythm:\n25 min study · 5 min tea', fontFamily: 'hand', fontSize: 18, color: '#3F4E3C', bgColor: '#FDF3D7'},
        {id: 's1-s2', type: 'sticker', x: 70, y: 66, width: 18, rotation: -12, zIndex: 4, stickerId: 'pen'},
      ]),
    },
    {
      userId,
      notebookId: studyNb.id,
      pageOrder: 1,
      title: 'Book quotes to keep',
      date: yesterday,
      mood: 'reflective',
      paperStyle: 'lined',
      paperTint: 'cream',
      borderStyle: 'dashed',
      templateId: 'reading',
      elementsJson: JSON.stringify([
        {id: 's2-h1', type: 'heading', x: 8, y: 7, width: 68, rotation: 0, zIndex: 3, content: 'Quotes tucked inside', fontFamily: 'hand', fontSize: 28, color: '#51445F', align: 'left'},
        {id: 's2-s1', type: 'sticker', x: 76, y: 6, width: 16, rotation: -6, zIndex: 4, stickerId: 'headphones'},
        {id: 's2-n1', type: 'sticky', x: 10, y: 22, width: 80, height: 24, rotation: 0.8, zIndex: 3, content: '“Attention is the rarest and purest form of generosity.”', fontFamily: 'hand', fontSize: 22, color: '#4C3F5E', bgColor: '#EAE3F6'},
        {id: 's2-l1', type: 'label', x: 10, y: 54, width: 28, height: 5.8, rotation: -2, zIndex: 4, stickerId: 'lbl_remember'},
        {id: 's2-t1', type: 'text', x: 10, y: 64, width: 80, rotation: 0, zIndex: 3, content: 'Note to self: read slower, take margins seriously, enjoy learning without rushing.', fontFamily: 'sans', fontSize: 13.5, color: '#51445F', align: 'left'},
      ]),
    },
    // Travel Diary
    {
      userId,
      notebookId: travelNb.id,
      pageOrder: 0,
      title: 'Postcard ideas',
      date: today,
      mood: 'joyful',
      paperStyle: 'blank',
      paperTint: 'ivory',
      borderStyle: 'botanical',
      templateId: 'travel',
      elementsJson: JSON.stringify([
        {id: 't1-w1', type: 'washi', x: 8, y: 3, width: 28, height: 4.8, rotation: -4, zIndex: 2, patternId: 'sage_stripes'},
        {id: 't1-s1', type: 'sticker', x: 72, y: 4, width: 17, rotation: 8, zIndex: 4, stickerId: 'post_stamp'},
        {id: 't1-h1', type: 'heading', x: 8, y: 11, width: 65, rotation: 0, zIndex: 3, content: 'Autumn coastal dream', fontFamily: 'hand', fontSize: 28, color: '#3D485E', align: 'left'},
        {id: 't1-s2', type: 'sticker', x: 10, y: 26, width: 18, rotation: -10, zIndex: 4, stickerId: 'camera'},
        {id: 't1-t1', type: 'text', x: 33, y: 25, width: 58, rotation: 0, zIndex: 3, content: 'Places on the list:\n• Quiet seaside bakery\n• Morning cliffside walk\n• Local bookshop with postcards', fontFamily: 'sans', fontSize: 13, color: '#3D485E', align: 'left'},
        {id: 't1-n1', type: 'sticky', x: 10, y: 58, width: 80, height: 24, rotation: 1.2, zIndex: 3, content: 'Pack a sweater, film camera, and plenty of blank pages.', fontFamily: 'hand', fontSize: 20, color: '#3C4D61', bgColor: '#E2EDF7'},
      ]),
    },
    {
      userId,
      notebookId: travelNb.id,
      pageOrder: 1,
      title: 'Little bag checklist',
      date: today,
      mood: 'calm',
      paperStyle: 'dotted',
      paperTint: 'cream',
      borderStyle: 'none',
      templateId: 'brain_dump',
      elementsJson: JSON.stringify([
        {id: 't2-h1', type: 'heading', x: 8, y: 7, width: 68, rotation: -1, zIndex: 3, content: 'Favorite carry-on things', fontFamily: 'hand', fontSize: 26, color: '#51445F', align: 'left'},
        {id: 't2-s1', type: 'sticker', x: 74, y: 6, width: 16, rotation: 8, zIndex: 4, stickerId: 'bag'},
        {id: 't2-t1', type: 'text', x: 8, y: 20, width: 84, rotation: 0, zIndex: 3, content: '• Travel journal & fountain pen\n• Earphones with cozy playlist\n• Silk scarf & herbal tea bags\n• Disposable camera for golden hour', fontFamily: 'sans', fontSize: 13.5, color: '#51445F', align: 'left', isBulletList: true},
        {id: 't2-s2', type: 'sticker', x: 12, y: 68, width: 15, rotation: -6, zIndex: 4, stickerId: 'leaves'},
        {id: 't2-s3', type: 'sticker', x: 72, y: 70, width: 15, rotation: 8, zIndex: 4, stickerId: 'heart'},
      ]),
    },
  ]);
}

export async function seedStarterNotebooksForUser(userId: number) {
  try {
    const today = isoDateOffset(0);
    const yesterday = isoDateOffset(-1);
    const twoDaysAgo = isoDateOffset(-2);
    await db.transaction(async (tx) => {
      await insertStarterNotebooks(tx, userId, today, yesterday, twoDaysAgo);
    });
  } catch (error) {
    console.error('Starter notebooks seed failed:', error);
    throw new Error('Could not create starter notebooks.', {cause: error});
  }
}
