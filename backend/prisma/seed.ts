
import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  // 1. Create categories
  const categories = [
    ['Road Damage', 'Potholes, broken roads, and pavement issues'],
    ['Garbage', 'Waste collection and illegal dumping'],
    ['Streetlight', 'Broken or malfunctioning street lighting'],
    ['Flooding', 'Drainage and standing water issues'],
    ['Public Facilities', 'Parks, benches, and civic buildings'],
    ['Other', 'Other community concerns'],
  ] as const

  for (const [name, description] of categories) {
    await prisma.category.upsert({
      where: { name },
      update: { description },
      create: { name, description },
    })
  }

  if (process.env.NODE_ENV === 'production' || process.env.SEED_DEMO_DATA !== 'true') {
    console.log('Categories are ready. Demo users and reports were not created.')
    return
  }

  // 2. Create demo users
  const passwordHash = await bcrypt.hash('Password123!', 12)

  const users = [
    {
      fullName: 'Alex Thompson',
      email: 'citizen@fixmycommunity.test',
      role: 'CITIZEN' as const,
    },
    {
      fullName: 'Morgan Chen',
      email: 'staff@fixmycommunity.test',
      role: 'STAFF' as const,
    },
    {
      fullName: 'Olivia Morgan',
      email: 'admin@fixmycommunity.test',
      role: 'ADMIN' as const,
    },
  ]

  for (const user of users) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {},
      create: { ...user, passwordHash },
    })
  }

  // 3. Get citizen account
  const citizen = await prisma.user.findUniqueOrThrow({
    where: { email: 'citizen@fixmycommunity.test' },
  })

  // 4. Get categories
  const road = await prisma.category.findUniqueOrThrow({
    where: { name: 'Road Damage' },
  })

  const garbage = await prisma.category.findUniqueOrThrow({
    where: { name: 'Garbage' },
  })

  const street = await prisma.category.findUniqueOrThrow({
    where: { name: 'Streetlight' },
  })

  const flooding = await prisma.category.findUniqueOrThrow({
    where: { name: 'Flooding' },
  })

  const facilities = await prisma.category.findUniqueOrThrow({
    where: { name: 'Public Facilities' },
  })

  const other = await prisma.category.findUniqueOrThrow({
    where: { name: 'Other' },
  })

  // 5. Sample community issues with local images
  const examples = [
    {
      referenceNo: 'DEMO-0000248',
      title: 'Broken streetlight on Maple Avenue',
      description:
        'The streetlight near the pedestrian crossing is not working and makes the road difficult to see at night.',
      location: 'Maple Avenue',
      status: 'IN_PROGRESS' as const,
      priority: 'HIGH' as const,
      categoryId: street.id,
      imageUrl: '/assets/issues/street-light-01.jpg',
    },
    {
      referenceNo: 'DEMO-0000247',
      title: 'Large pothole near school entrance',
      description:
        'A large pothole near the school entrance may be dangerous for cyclists and vehicles.',
      location: 'Oak District',
      status: 'UNDER_REVIEW' as const,
      priority: 'URGENT' as const,
      categoryId: road.id,
      imageUrl: '/assets/issues/road-damage-01.jpg',
    },
    {
      referenceNo: 'DEMO-0000246',
      title: 'Garbage piling up near residential area',
      description:
        'Garbage has been accumulating for several days near the residential area and is causing an unpleasant smell.',
      location: 'Pine Street',
      status: 'PENDING' as const,
      priority: 'HIGH' as const,
      categoryId: garbage.id,
      imageUrl: '/assets/issues/garbage-01.jpg',
    },
    {
      referenceNo: 'DEMO-0000245',
      title: 'Blocked drainage causing water accumulation',
      description:
        'The drainage system appears to be blocked, causing water to accumulate on the road after rainfall.',
      location: 'River Road',
      status: 'IN_PROGRESS' as const,
      priority: 'URGENT' as const,
      categoryId: flooding.id,
      imageUrl: '/assets/issues/drainage-01.jpg',
    },
    {
      referenceNo: 'DEMO-0000244',
      title: 'Damaged park bench needs repair',
      description:
        'One of the public benches in the community park is broken and may cause injuries to visitors.',
      location: 'Central Community Park',
      status: 'PENDING' as const,
      priority: 'LOW' as const,
      categoryId: facilities.id,
      imageUrl: '/assets/community-hero.png',
    },
    {
      referenceNo: 'DEMO-0000243',
      title: 'Illegal dumping near public walkway',
      description:
        'Several bags of household waste have been dumped beside the public walkway.',
      location: 'Greenwood Lane',
      status: 'UNDER_REVIEW' as const,
      priority: 'MEDIUM' as const,
      categoryId: garbage.id,
      imageUrl: '/assets/issues/garbage-03.jpg',
    },
    {
      referenceNo: 'DEMO-0000242',
      title: 'Damaged pavement along main road',
      description:
        'The pavement is cracked and uneven, making it difficult for pedestrians to walk safely.',
      location: 'Main Street',
      status: 'RESOLVED' as const,
      priority: 'MEDIUM' as const,
      categoryId: road.id,
      imageUrl: '/assets/issues/road-damage-02.jpg',
    },
    {
      referenceNo: 'DEMO-0000241',
      title: 'Streetlight not working near bus stop',
      description:
        'The streetlight near the bus stop has stopped working, leaving the area dark at night.',
      location: 'West District Bus Stop',
      status: 'PENDING' as const,
      priority: 'HIGH' as const,
      categoryId: street.id,
      imageUrl: '/assets/issues/street-light-02.jpg',
    },
    {
      referenceNo: 'DEMO-0000240',
      title: 'Playground equipment is damaged',
      description:
        'The playground equipment has visible damage and may be unsafe for children.',
      location: 'Sunshine Playground',
      status: 'IN_PROGRESS' as const,
      priority: 'HIGH' as const,
      categoryId: facilities.id,
      imageUrl: '/assets/community-hero.png',
    },
    {
      referenceNo: 'DEMO-0000239',
      title: 'Unidentified issue in community area',
      description:
        'An issue has been reported in the community area and requires further inspection by the responsible team.',
      location: 'East Community Area',
      status: 'PENDING' as const,
      priority: 'MEDIUM' as const,
      categoryId: other.id,
      imageUrl: '/assets/community-hero.png',
    },
  ]

  // 6. Insert issues and update their images
  for (const example of examples) {
    const { imageUrl, ...issueData } = example

    await prisma.issue.upsert({
      where: {
        referenceNo: issueData.referenceNo,
      },

      // Update existing sample issue and replace its old images
      update: {
        ...issueData,
        images: {
          deleteMany: {},
          create: {
            url: imageUrl,
          },
        },
      },

      // Create new sample issue with its image
      create: {
        ...issueData,
        reporterId: citizen.id,
        images: {
          create: {
            url: imageUrl,
          },
        },
      },
    })
  }

  console.log('Seed completed successfully!')
  console.log(`Created or updated ${examples.length} sample issues and their images.`)
  console.log('Demo users and reports were created for local development only.')
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
