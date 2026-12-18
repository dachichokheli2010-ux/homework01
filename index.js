import fetch from 'node-fetch'
import moment from 'moment'
import fs from 'fs/promises'

// საერთო ფუნქცია: წამოიღებს და დააბრუნებს JSON-ს
async function getData(url) {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Request failed: ${res.status} ${url}`)
    return res.json()
}

async function writeJson(fileName, data) {
    await fs.writeFile(fileName, JSON.stringify(data, null, 2))
    console.log(`✔ ${fileName} written (${Array.isArray(data) ? data.length + ' items' : 'object'})`)
}

// 1) რეცეპტები
async function getRecipes() {
    const data = await getData('https://dummyjson.com/recipes?limit=0')
    const recipes = data.recipes.map(({ name, ingredients, prepTimeMinutes, rating }) => ({
        name,
        ingredients,
        prepTimeMinutes,
        rating,
    }))
    await writeJson('recipes.json', recipes)
    return recipes
}

// 2) იუზერები
async function getUsers() {
    const data = await getData('https://dummyjson.com/users?limit=0')
    const users = data.users.map((user) => ({
        id: user.id,
        fullName: `${user.firstName} ${user.lastName}`,
        email: user.email,
        birthDate: moment(user.birthDate, 'YYYY-M-D').format('DD/MM/YYYY'),
        country: user.address.country,
    }))
    await writeJson('users.json', users)
    return users
}

// 3) დამატებითი: სტატისტიკა ორივე ფაილიდან
async function makeStats(recipes, users) {
    const avgRating = recipes.reduce((sum, r) => sum + r.rating, 0) / recipes.length

    const topRecipes = [...recipes]
        .sort((a, b) => b.rating - a.rating)
        .slice(0, 5)
        .map((r) => ({ name: r.name, rating: r.rating }))

    const quickRecipes = recipes
        .filter((r) => r.prepTimeMinutes <= 15)
        .map((r) => ({ name: r.name, prepTimeMinutes: r.prepTimeMinutes }))

    const ingredientCount = {}
    recipes.forEach((r) => r.ingredients.forEach((i) => {
        ingredientCount[i] = (ingredientCount[i] || 0) + 1
    }))
    const popularIngredients = Object.entries(ingredientCount)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([name, count]) => ({ name, count }))

    const usersByCountry = {}
    users.forEach((u) => {
        usersByCountry[u.country] = (usersByCountry[u.country] || 0) + 1
    })

    const ages = users.map((u) => moment().diff(moment(u.birthDate, 'DD/MM/YYYY'), 'years'))
    const withAge = users.map((u, i) => ({ fullName: u.fullName, age: ages[i] }))
    const byAge = [...withAge].sort((a, b) => a.age - b.age)

    const stats = {
        generatedAt: moment().format('DD/MM/YYYY HH:mm:ss'),
        recipes: {
            total: recipes.length,
            averageRating: Number(avgRating.toFixed(2)),
            topRated: topRecipes,
            quickRecipes,
            popularIngredients,
        },
        users: {
            total: users.length,
            averageAge: Math.round(ages.reduce((s, a) => s + a, 0) / ages.length),
            youngest: byAge[0],
            oldest: byAge[byAge.length - 1],
            byCountry: usersByCountry,
        },
    }
    await writeJson('stats.json', stats)
}

async function main() {
    try {
        const [recipes, users] = await Promise.all([getRecipes(), getUsers()])
        await makeStats(recipes, users)
    } catch (err) {
        console.error('✖ Error:', err.message)
        process.exit(1)
    }
}

main()
