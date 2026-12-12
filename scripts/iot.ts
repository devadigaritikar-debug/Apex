setInterval(
  () =>
    console.log(
      JSON.stringify({
        sample: true,
        at: new Date(),
        waterCm: Math.round(8 + 6 * Math.sin(Date.now() / 10000)),
      }),
    ),
  5000,
)
